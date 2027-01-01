FROM oven/bun:1.4.5-alpine AS web
WORKDIR /yonder
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts --production
COPY web web
RUN mkdir -p api/internal/web/dist && bun run build:web

FROM golang:1.27-alpine AS api
WORKDIR /yonder/api
COPY api/go.mod api/go.sum ./
RUN go mod download
COPY api .
COPY --from=web /yonder/api/internal/web/dist internal/web/dist
RUN CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o /yonder/app . && mkdir /data

FROM gcr.io/distroless/static-debian12:nonroot
ENV PORT=3200 DATA_DIR=/data
COPY --from=api /yonder/app /yonder
# El volumen hereda este dueño; sin él, la app no podría escribir
COPY --from=api --chown=nonroot:nonroot /data /data
VOLUME /data
EXPOSE 3200
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD ["/yonder", "health"]
ENTRYPOINT ["/yonder"]
