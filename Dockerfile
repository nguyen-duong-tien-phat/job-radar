FROM node:22-bookworm-slim
# The claude CLI does the web search, on the user's own Claude plan (log in once: see README).
RUN npm i -g @anthropic-ai/claude-code && apt-get update && apt-get install -y --no-install-recommends tini && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV JOB_RADAR_DOCKER=1 CLAUDE_CONFIG_DIR=/claude NODE_ENV=production
EXPOSE 3000
ENTRYPOINT ["tini", "--"]
CMD ["sh", "-c", "npx tsx scripts/scheduler.mts & exec npx next start"]
