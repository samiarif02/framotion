# The MCP server with ffmpeg, for a host that runs servers in containers. Mount the folder with your videos.
#   docker build -t framotion . && docker run -i --rm -v "$PWD:/work" framotion
FROM rust:1-slim AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock GUIDE.md ./
COPY src src
COPY examples examples
COPY templates templates
RUN cargo build --release --locked

FROM debian:stable-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
COPY --from=build /src/target/release/framotion /usr/local/bin/framotion
WORKDIR /work
CMD ["framotion", "mcp"]
