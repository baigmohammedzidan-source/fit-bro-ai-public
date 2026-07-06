FROM node:20-slim

WORKDIR /app

# Install Python3, pip and build essentials needed by some Python packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    python3-venv \
    && rm -rf /var/lib/apt/lists/*

# Create a venv so pip installs don't conflict with system packages
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Install Python dependencies first (layer cache)
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Install ALL Node dependencies (dev deps needed for the build step)
COPY package*.json ./
RUN npm ci

# Copy rest of the source and build the frontend + server bundle
COPY . .
RUN npm run build

# Prune dev dependencies after build to keep the image lean
RUN npm prune --omit=dev

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "dist/server.cjs"]
