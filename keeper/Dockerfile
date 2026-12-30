# Build from the top of the repository, because the keeper shares the website's copy of the ABI:
#   docker build -f keeper/Dockerfile -t parivault-keeper .
# The exact image, so that every build starts from the same one. Dependabot proposes newer ones.
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /app
COPY keeper/package.json keeper/package-lock.json keeper/
RUN cd keeper && npm ci --omit=dev && npm cache clean --force
COPY keeper/src keeper/src
COPY web/src/fund/abi.ts web/src/fund/abi.ts
USER node
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s --start-period=90s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
ENTRYPOINT ["node", "keeper/src/keeper.ts", "--watch", "--health", "0.0.0.0:8080", "--log", "json"]
