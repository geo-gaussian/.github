#!/bin/sh
tsx scripts/docs.ts --list "$@" | xargs -Ifilename tsx scripts/docs.ts --source=filename
