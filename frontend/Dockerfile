FROM oven/bun:1.3.14-alpine

WORKDIR /app
RUN chown bun:bun /app

USER bun

COPY --chown=bun:bun package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY --chown=bun:bun . .

EXPOSE 5173

CMD ["bun", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]
