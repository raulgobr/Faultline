#!/usr/bin/env bash
# Run from the project root. Compare the same 480-step probe across versions.
set -eu
dest=audit/realism-075/evidence
for variant in '' -2 -3; do
  for run in quiet launch; do
    flags=()
    if [ "$run" = quiet ]; then flags+=(--quiet); fi
    echo "$run$variant"
    flock -w 300 /tmp/faultline-realism.lock ${GUARD:+"$GUARD"} node audit/realism-074/probes/launch.mjs "${flags[@]}" > "$dest/$run$variant.json"
  done
done
