FROM node:24-alpine AS web
RUN npm install --global pnpm@12.25.1
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY apps/web apps/web
RUN pnpm --filter @yonder/web build

FROM golang:1.27-alpine AS api
WORKDIR /repo/apps/api
COPY apps/api/go.mod apps/api/go.sum ./
RUN go mod download
COPY apps/api .
COPY --from=web /repo/apps/api/internal/web/dist internal/web/dist
RUN CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o /yonder . && mkdir /data

FROM gcr.io/distroless/static-debian12:nonroot
ENV PORT=3200 DATA_DIR=/data
COPY --from=api /yonder /yonder
# El volumen hereda este dueño; sin él, la app no podría escribir
COPY --from=api --chown=nonroot:nonroot /data /data
VOLUME /data
EXPOSE 3200
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD ["/yonder", "health"]
ENTRYPOINT ["/yonder"]
