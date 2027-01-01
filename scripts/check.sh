#!/usr/bin/env bash
# Lo que debe estar en verde antes de subir. Los dos lados corren a la vez.
cd "$(dirname "$0")/.." || exit 1

api() { cd api && [ -z "$(gofmt -l .)" ] && go vet ./... && go test -race ./...; }
web() { bunx biome check . && bunx tsc -p web && bun test web; }

api & api_job=$!
web & web_job=$!
wait "$api_job"; api_status=$?
wait "$web_job"; web_status=$?
[ "$api_status" -eq 0 ] && [ "$web_status" -eq 0 ] && echo "Todo en orden."
