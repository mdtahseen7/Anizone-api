# Anizone

An open-source API for extracting video streams from Anizone, deployed as a Cloudflare Worker.

## Overview

This project provides a serverless API designed to search for anime, retrieve title details and episode lists, and extract streaming URLs from the Anizone platform. The response formats are clean, making integration simple for front-end clients or media players.

## API Endpoints

The API is structured around RESTful principles. All successful responses return a JSON payload with a `success: true` flag and the results inside a `data` object.

### 1. Root / Welcome
Returns basic API information, available endpoints, and features.
- **Method:** `GET`
- **Endpoint:** `/`
- **Example Usage:**
  ```bash
  curl http://localhost:8787/
  ```

### 2. Search Anime
Search for anime titles.
- **Method:** `GET`
- **Endpoint:** `/search?q={query}`
- **Parameters:**
  - `q` (required): The search query.
- **Example Usage:**
  ```bash
  curl "http://localhost:8787/search?q=naruto"
  ```

### 3. Get Anime Info
Retrieve details for a specific anime, including its metadata and episode list.
- **Method:** `GET`
- **Endpoint:** `/info/{id}`
- **Parameters:**
  - `id` (required): The anime identifier (slug).
- **Example Usage:**
  ```bash
  curl http://localhost:8787/info/naruto-shippuden
  ```

### 4. Get Episodes
Retrieve only the list of episodes for a specific anime.
- **Method:** `GET`
- **Endpoint:** `/episodes/{id}`
- **Parameters:**
  - `id` (required): The anime identifier.
- **Example Usage:**
  ```bash
  curl http://localhost:8787/episodes/naruto-shippuden
  ```

### 5. Get Streaming Sources
Retrieve the actual streaming M3U8 links, subtitles (VTT), and other extraction data for a specific episode.
- **Method:** `GET`
- **Endpoint:** `/sources?id={id}&episodeId={episodeId}`
- **Parameters:**
  - `id` (required): The anime identifier.
  - `episodeId` (required): The specific episode identifier.
- **Example Usage:**
  ```bash
  curl "http://localhost:8787/sources?id=naruto-shippuden&episodeId=someId"
  ```

### 6. HLS Proxy
Proxies the stream or playlist file, rewriting URLs to pass through the proxy.
- **Method:** `GET`
- **Endpoint:** `/proxy?url={encodedStreamUrl}`
- **Parameters:**
  - `url` (required): The URL-encoded stream link.
- **Example Usage:**
  ```bash
  curl "http://localhost:8787/proxy?url=https%3A%2F%2Fexample.com%2Fstream.m3u8"
  ```

## Usage and Proxy Information

The streaming links extracted by this server are primarily HLS (HTTP Live Streaming) formats. 

A proxy server is not needed to play these streams. You can pass the extracted HLS URLs directly to your video player, as they can be played directly without requiring any specific headers or authentications on the client side.

## Local Development

Use the following commands to install dependencies and run the worker locally:

1. Install packages:
   ```bash
   npm install
   ```

2. Run the development server with Wrangler:
   ```bash
   npm run dev
   ```

## Deployment

Deploy the worker straight to Cloudflare using Wrangler:

```bash
npm run deploy
```
