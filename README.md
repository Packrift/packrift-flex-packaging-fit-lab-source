# Packrift Flex Packaging Fit Lab Source Package

Public source-of-record package for the live Packrift Flex Packaging Fit Lab.

Live site:

https://packrift-flex-packaging-fit-lab.vercel.app/

Source repository:

https://github.com/Packrift/packrift-flex-packaging-fit-lab-source

## Scope

This package mirrors the public static corpus that is already live and indexable:

- 131 sitemap URLs.
- 112 HTML files.
- 108 scenario pages under `scenarios/`.
- 108 scenario records in `data/scenario-index.csv`.
- 108 scenario records in `data/scenario-index.jsonl`.
- AI and crawler sidecars under `ai/`, `.well-known/`, and `data/`.
- `sitemap.xml`, `robots.txt`, `llms.txt`, `metadata.json`, and citation metadata.

The source package intentionally excludes local deployment metadata, screenshots, IndexNow/Wayback logs, verification JSON, Vercel project metadata, and local generator scripts.

## Validation

Validation artifact:

`SOURCE_PACKAGE_VALIDATION.md`

Evidence from final package validation on 2026-06-04 10:08 UTC:

- 131 sitemap URLs mapped to included local files.
- 12 JSON or JSON-LD files parsed successfully.
- 108 scenario rows were present in both CSV and JSONL outputs.
- 19 representative live URLs byte-matched the local package.
- No local path, token, password, passkey, API key, or account-private marker was found.

## Count Treatment

This repository is a public GitHub source package for an existing Packrift-owned resource. It can count as a verified GitHub discovery/authority surface once pushed and read back, but it does not recalculate or double-count the already-live Flex Lab sitemap URLs.

Software Heritage archival, if submitted, remains pending until the Save Code Now task produces a non-null snapshot SWHID.
