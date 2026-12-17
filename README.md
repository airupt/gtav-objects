# GTA V Objects

Browse every GTA V prop in 3D, straight from the game files.

Site: https://gtav-objects.airupt.dev

![Objects](docs/screenshot.png)

## Features

- 14,734 props, each with its highest-detail model and textures.
- Search by name, ytyp or hash (hex or signed).
- Orbit, zoom and pan around the model. A grid under it gives the scale.
- Name, joaat hash, size in metres, triangle count and source ytyp. Click a value to copy it.
- The search and the open prop are kept in the URL.

## Data

The models are exported from a local GTA V install with [CodeWalker.Core](https://github.com/dexyfex/CodeWalker). A prop is any archetype that comes from a ytyp in a `props` folder or whose name starts with `prop_`. The exporter writes the high LOD of each one as a GLB with its diffuse textures, at most 256 px. `pack.mjs` turns the textures into WebP and compresses the geometry with [gltfpack](https://github.com/zeux/meshoptimizer) (meshopt).

## Run

```sh
npm install
cp .env.example .env.local
npm run dev
```

`VITE_DATA_URL` points at the published data folder.

## Export and publish the data

Requires Windows, the .NET 11 SDK, [CodeWalker](https://github.com/dexyfex/CodeWalker) cloned next to this repo (`../CodeWalker`) and GTA V installed. Set `GTAV_DIR` if the game is not in the default Rockstar Launcher folder.

```sh
npm run export
npm run pack
node publish.mjs data stage gtav/objects/v1/
node publish.mjs data stage gtav/objects/v1/ go
```

`publish.mjs` writes every data file under a content-hashed name, plus an `index.json` that maps each name to its file. Without `go` it only reports what is new. With `go` it uploads the new files with a one-year immutable cache, then `index.json` last with a five-minute cache. R2 credentials come from `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET`.

## Deploy

```sh
npm run deploy
```

Builds the site and deploys it as a Cloudflare Worker with static assets.

## License

MIT
