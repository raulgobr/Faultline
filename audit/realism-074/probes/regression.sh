#!/usr/bin/env bash
# Run from the project root. Optional GUARD is a path to the host's limits script.
set -eu
dest=audit/realism-074/evidence
files=(test/*.test.js)
for ((start=0; start<${#files[@]}; start+=7)); do
  group=$((start / 7 + 1))
  log="$dest/suite-$group.log"
  echo "Batch $group, ${files[$start]}"
  flock -w 220 /tmp/faultline-realism.lock ${GUARD:+"$GUARD"} npm test -- "${files[@]:$start:7}" > "$log" 2>&1 || { tail -14 "$log" | cut -c1-245; exit 1; }
  tail -5 "$log"
done
