# Use the official Node.js LTS image (latest LTS is version 18)
FROM node:18

# Install dependencies for Tesseract.js and sharp
RUN apt-get update && apt-get install -y --no-install-recommends \
    apt-transport-https \
    ca-certificates \
    gnupg \
    libc6 \
    libgcc1 \
    libgomp1 \
    libstdc++6 \
    libpng16-16 \
    libjpeg62-turbo \
    zlib1g \
    libtiff6 \
    libgif7 \
    tesseract-ocr \
    build-essential \
    libcairo2-dev \
    libpango1.0-dev \
    libjpeg-dev \
    libpng-dev \
    libgif-dev \
    libvips-dev \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get clean

# Set the working directory
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install Node.js dependencies, including 'sharp', 'tesseract.js', and 'cheerio'
RUN npm install

# Copy the rest of your application code
COPY . .

# Expose port 3000
EXPOSE 3000

# Start the application
CMD ["node", "app.js"]
