"""Proves the arithmetic of a round for every amount, where the tests can only try some.

    pip install -r proofs/requirements.txt
    python proofs/prove.py [file for the result]     proves the claims, then checks that wrong rules are caught

The fund knows only 4097 fill ratios and 4097 credit rates. For each of them Z3 has to show that no amounts
break a claim. It works on the formulas below, in whole numbers. `SOURCE` ties them to the contract: when one of
those lines changes, this stops and has to be read again. The formulas are written by hand.

It takes three things for granted, and the tests check them: no total passes `MOST`, the requests of a round add up to
its total, and the positions add up to the base for credits. It does not cover who may call what, the encryption, the
tokens and the clock. Those are for the tests and for an auditor.
"""
import hashlib
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from z3 import And, If, Int, Not, Solver, sat, unsat

CONTRACTS = Path(__file__).resolve().parent.parent / "src"
SOURCE = {
    "EncryptedRatio.sol": [
        "ebool covered = FHE.ge(numerator, denominator); euint64 remainder = FHE.shl(numerator, BITS);",
        "euint64 step = _shifted(denominator, left); ebool fits = FHE.ge(remainder, step); "
        "ratio = FHE.select(fits, FHE.or(ratio, uint16(1) << left), ratio); "
        "if (left > 0) remainder = FHE.select(fits, FHE.sub(remainder, step), remainder);",
        "return FHE.select(covered, FHE.asEuint64(ONE), FHE.asEuint64(ratio));",
        "return FHE.shr(FHE.mul(amount, ratio), BITS);",
        "steps[0] = _shifted(denominator, low); steps[1] = _shifted(denominator, low + 1); steps[2] = FHE.add(steps[0], steps[1]);",
        "ratio = FHE.select(fits[1], FHE.or(ratio, uint16(2) << low), ratio); "
        "ratio = FHE.select(FHE.select(fits[1], fits[2], fits[0]), FHE.or(ratio, uint16(1) << low), ratio);",
        "FHE.select(fits[1], FHE.select(fits[2], steps[2], steps[1]), FHE.select(fits[0], steps[0], remainder));",
    ],
    "Parivault.sol": [
        "euint64 fillRatio = EncryptedRatio.cappedRatio(cash, requested, PAIRED_BITS); "
        "(euint64 payRatio, euint64 costRatio) = _splitFill(fillRatio); "
        "euint64 paid = requested.apply_(payRatio); euint64 exitCost = requested.apply_(costRatio);",
        "_liquid = FHE.allowThis(FHE.sub(_liquid, paid));",
        "_surplus = FHE.allowThis(FHE.add(_surplus, exitCost)); _owed = FHE.allowThis(FHE.sub(_owed, exitCost));",
        "euint32 mild = FHE.sub(uint32(EncryptedRatio.ONE), fill);",
        "euint32 deep = FHE.sub(uint32(2 * EncryptedRatio.ONE), FHE.shl(fill, 2)); "
        "euint32 product = FHE.mul(fill, FHE.select(FHE.lt(fill, DEEP_SHORTAGE), deep, mild)); "
        "euint32 kept = FHE.shr(product, EncryptedRatio.BITS + EXIT_COST_SHIFT); "
        "return (FHE.asEuint64(FHE.sub(fill, kept)), FHE.asEuint64(kept));",
        "euint64 pay = h.requested.apply_(e.payRatio); "
        "euint64 unfilled = h.requested.apply_(FHE.sub(EncryptedRatio.ONE, e.fillRatio));",
        "euint64 rate = EncryptedRatio.cappedRatio(FHE.shl(_surplus, CREDIT_SHIFT), _active, 0); "
        "uint64 roundUp = (uint64(1) << CREDIT_BITS) - 1; "
        "euint64 credited = FHE.shr(FHE.add(FHE.mul(_active, rate), roundUp), CREDIT_BITS);",
        "euint128 scaled = FHE.shr(FHE.mul(FHE.asEuint128(h.position), growth), CREDIT_BITS);",
        "uint64 public constant CAPACITY = uint64(1) << 50;",
        "uint8 private constant CREDIT_BITS = EncryptedRatio.BITS + CREDIT_SHIFT;",
    ],
}
WORD = 2**64
# Deposits stop at CAPACITY. `_mostActive` keeps as much again for credited exit costs, and `fundYield` as much for interest.
MOST = 3 * 2**50

CLAIMS = {
    "division": "The encrypted division gives the exact share, rounded down, and nothing in it overflows.",
    "split": "The payout share and the exit cost add up to the share that is filled. The cost is at most 6.25% of it.",
    "cash": "A round never pays out more than the cash it had, exit cost included.",
    "people": "However many people ask, their payouts add up to no more than the round set aside.",
    "books": "Payouts and returned requests add up to no more than was asked for, less the exit cost.",
    "loss": "Besides the exit cost, rounding costs one person less than two millionths of a USDC in a round.",
    "alike": "Two people who ask in one round get the same share. The larger request never gets less money.",
    "credits": "Credits never use more than the exit costs collected, and people are never promised more than was booked, over any number of rounds.",
}


def constant(text, name):
    value = re.search(rf"constant {name} = (\d+);", text)
    if not value:
        sys.exit(f"The contract has no plain constant {name} any more. Read this proof again.")
    return int(value.group(1))


def read_contract():
    texts = {}
    for name, lines in SOURCE.items():
        code = re.sub(r"//[^\n]*", "", (CONTRACTS / name).read_text(encoding="utf8"))
        texts[name] = re.sub(r"\s+", " ", code)
        for line in lines:
            if line not in texts[name]:
                sys.exit(f"{name} no longer contains this, so the proof is about other code:\n{line}")
    ratio, fund = texts["EncryptedRatio.sol"], texts["Parivault.sol"]
    return {
        "bits": constant(ratio, "BITS"), "paired": constant(fund, "PAIRED_BITS"), "deep": constant(fund, "DEEP_SHORTAGE"),
        "cost_shift": constant(fund, "EXIT_COST_SHIFT"), "credit_shift": constant(fund, "CREDIT_SHIFT"),
    }


def source_hash():
    """The same value as `sourceHash` in evidence/lib.mjs."""
    files = sorted(CONTRACTS.iterdir(), key=lambda path: path.name)
    text = "\n".join(f"{path.name}\n{path.read_text(encoding='utf8')}" for path in files)
    return hashlib.sha256(text.encode()).hexdigest()


def holds(given, claim):
    """True when no whole numbers satisfy `given` and break `claim`. An undecided case is not a proof."""
    solver = Solver()
    solver.set("timeout", 20_000)
    solver.add(given, Not(claim))
    answer = solver.check()
    if answer not in (sat, unsat):
        raise RuntimeError(f"Undecided: {solver.reason_unknown()}")
    return answer == unsat


def split(fill, c, wrong=None):
    one = 1 << c["bits"]
    product = fill * (2 * one - 4 * fill if fill < c["deep"] else one - fill)
    if not 0 <= product < 2**32:
        return None
    kept = product >> (c["bits"] + c["cost_shift"])
    return (fill if wrong == "free exit" else fill - kept), kept


def division(c, paired):
    """One step at a time: what has been found so far times the denominator, plus the remainder, stays the numerator."""
    d, rest, found = Int("d"), Int("rest"), Int("found")
    steps = 0
    left = c["bits"]
    if not holds(And(0 <= rest, rest < d, d < 2**52), And(rest * 2**left < d * 2**left, rest * 2**left < WORD)):
        return False, steps
    while left > paired:
        left -= 1
        step = d * 2**left
        fits = rest >= step
        after = If(fits, rest - step, rest)
        total = found + If(fits, step, 0)
        given = And(0 < d, d < 2**52, 0 <= rest, rest < d * 2 ** (left + 1), rest < WORD)
        if not holds(given, And(step < WORD, 0 <= after, after < step, total + after == found + rest)):
            return False, steps
        steps += 1
    while left > 0:
        left -= 2
        s = [d * 2**left, d * 2 ** (left + 1), d * 3 * 2**left]
        fits = [rest >= x for x in s]
        after = If(fits[1], If(fits[2], rest - s[2], rest - s[1]), If(fits[0], rest - s[0], rest))
        bits = If(fits[1], 2, 0) + If(If(fits[1], fits[2], fits[0]), 1, 0)
        total = If(bits == 3, s[2], If(bits == 2, s[1], If(bits == 1, s[0], 0)))
        given = And(0 < d, d < 2**52, 0 <= rest, rest < d * 2 ** (left + 2), rest < WORD)
        if not holds(given, And(s[2] < WORD, 0 <= after, after < s[0], total + after == rest)):
            return False, steps
        steps += 1
    # No remainder of a whole denominator is left, so what was found is the quotient rounded down.
    return left == 0, steps


def fill_case(job):
    """Every claim about one fill ratio. `wrong` swaps one rule for a plausible mistake."""
    fill, c, wrong = job
    one = 1 << c["bits"]
    parts = split(fill, c, wrong)
    if parts is None:
        return ["split"]
    pay, cost = parts
    failed = []
    if pay + cost != fill or cost < 0 or cost * 16 > fill or (fill == one and cost):
        failed.append("split")
    total, cash, mine, others, asked, yours = (Int(n) for n in ("total", "cash", "mine", "others", "asked", "yours"))
    amounts = And(0 <= total, total <= MOST, 0 <= cash, cash <= MOST)
    # `fill` is the exact share rounded down, which is what `division` shows. In full only when everybody is covered.
    rounded = cash >= total if fill == one else And(cash < total, one * cash >= total * fill, one * cash < total * (fill + 1))
    paid = (total * pay + (one - 1 if wrong == "round up" else 0)) / one
    exit_cost = (total * cost) / one
    if not holds(And(amounts, rounded), And(total * one < WORD, paid + exit_cost <= cash)):
        failed.append("cash")

    payout = (mine * pay + (one - 1 if wrong == "round up" else 0)) / one
    back = (mine * (one - fill)) / one
    # `others` has been handed to the people before, who asked for `asked`. One more person keeps the bound.
    person = And(0 <= mine, mine <= MOST, 0 <= asked, asked <= MOST, 0 <= others)
    adds_up = holds(And(person, one * others <= asked * pay), one * (others + payout) <= (asked + mine) * pay)
    if not (adds_up and holds(And(0 <= total, one * others <= total * pay), others <= (total * pay) / one)):
        failed.append("people")
    share = pay + one - fill  # what is left of each request after the exit cost
    adds_up = holds(And(person, one * others <= asked * share), one * (others + payout + back) <= (asked + mine) * share)
    if not (adds_up and holds(And(0 <= total, one * others <= total * share), others <= total - exit_cost)):
        failed.append("books")
    lost = one * mine - one * (payout + back) - mine * cost
    if not holds(And(0 <= mine, mine <= MOST), And(0 <= lost, lost < 2 * one)):
        failed.append("loss")
    other_payout = (yours * pay + (one - 1 if wrong == "round up" else 0)) / one
    exact = And(one * payout <= mine * pay, mine * pay - one * payout < one)
    if not holds(And(0 <= yours, yours <= mine, mine <= MOST), And(exact, other_payout <= payout)):
        failed.append("alike")
    return failed


def credit_case(job):
    rate, c, wrong = job
    one = 1 << c["bits"]
    unit = 1 << (c["bits"] + c["credit_shift"])
    surplus, active, position, promised, before = (Int(n) for n in ("surplus", "active", "position", "promised", "before"))
    offered = surplus * 2 ** c["credit_shift"]
    capped = offered >= active if rate == one else And(offered < active, active * rate <= offered * one)
    credited = (active * rate + (0 if wrong == "book down" else unit - 1)) / unit
    given = And(0 <= surplus, surplus <= MOST, 0 <= active, active <= MOST, capped)
    if wrong == "credit twice":
        credited = 2 * credited
    if not holds(given, And(offered < WORD, active * rate + unit - 1 < WORD, credited <= surplus)):
        return ["credits"]
    person = And(0 <= position, position <= MOST, 0 <= before, before <= MOST, 0 <= promised, unit * promised <= before * rate)
    if not holds(person, unit * (promised + (position * rate) / unit) <= (before + position) * rate):
        return ["credits"]
    # Somebody may collect the credits of many closes at once, and then they are rounded down only once. So each close has to
    # book at least the exact amount: `before` was due from the closes so far, and `booked` covers it.
    booked = Int("booked")
    due = before + active * rate
    keeps_up = holds(And(given, 0 <= before, 0 <= booked, unit * booked >= before), unit * (booked + credited) >= due)
    return [] if keeps_up and holds(And(0 <= promised, 0 <= before, unit * promised <= before, unit * booked >= before), promised <= booked) else ["credits"]


# What each mistake has to break. A proof that accepts one of these would prove nothing.
MISTAKES = {"free exit": "cash", "round up": "people", "book down": "credits", "credit twice": "credits"}


def main():
    c = read_contract()
    one = 1 << c["bits"]
    # The fill ratio finds its last bits in pairs. The credit rate finds every bit alone.
    divisions = [division(c, paired) for paired in (c["paired"], 0)]
    steps = sum(count for _, count in divisions)
    failed = [] if all(proved for proved, _ in divisions) else ["division"]
    with ProcessPoolExecutor() as pool:
        every = range(one + 1)
        found = pool.map(fill_case, [(f, c, None) for f in every], chunksize=64)
        found = [*found, *pool.map(credit_case, [(r, c, None) for r in every], chunksize=64)]
        failed += sorted({name for names in found for name in names})
        some = range(1, one, 97)  # a mistake shows up quickly, so a sample is enough here
        caught = {}
        for wrong, breaks in MISTAKES.items():
            case = credit_case if breaks == "credits" else fill_case
            caught[wrong] = any(breaks in names for names in pool.map(case, [(n, c, wrong) for n in some], chunksize=8))
    for name, claim in CLAIMS.items():
        print(f"{'FAILED' if name in failed else 'proved'}  {claim}")
    for wrong, seen in caught.items():
        print(f"{'caught' if seen else 'MISSED'}  a wrong rule: {wrong}")
    if len(sys.argv) > 1:
        result = {
            "what": "Proved with Z3 on the formulas of the contract, for every amount up to the bound.",
            "contractSource": source_hash(), "largestTotal": str(MOST), "fillRatios": one + 1, "creditRates": one + 1, "divisionSteps": steps,
            "claims": [{"claim": claim, "proved": name not in failed} for name, claim in CLAIMS.items()],
            "wrongRules": [{"rule": wrong, "caught": seen} for wrong, seen in caught.items()],
            "takenForGranted": ["no total passes largestTotal", "requests add up to the total of their round", "positions add up to the base for credits"],
            "notCovered": ["that the formulas, written by hand, say the same as the code", "who may call what", "the encryption", "the tokens", "the clock and interest over time"],
        }
        Path(sys.argv[1]).write_text(json.dumps(result, indent=2) + "\n", encoding="utf8", newline="\n")
    sys.exit(1 if failed or not all(caught.values()) else 0)


if __name__ == "__main__":
    main()
