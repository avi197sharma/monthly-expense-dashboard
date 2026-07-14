# Use official lightweight Node.js 20 Alpine image
FROM node:20-alpine

# Set working directory inside container
WORKDIR /app

# Copy package descriptors first for optimal Docker caching
COPY package*.json ./

# Install production dependencies cleanly
RUN npm install --omit=dev

# Copy application source code
COPY . .

# Ensure data directory exists
RUN mkdir -p /app/data

# Expose standard Cloud Run port
EXPOSE 8080

# Start server
CMD ["node", "server.js"]
