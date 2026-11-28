# WikiPortraits Halide UI

Styles and scripts for WikiPortraits websites.

Run `npm run serve` to see the documentation at http://localhost:8000.

## Install

```bash
npm install --save-exact @wikiportraits/halide
```

### Serving

Serve the package's `dist` folder at a path like `/halide`.

- With a build step, copy `node_modules/@wikiportraits/halide/dist` into the build output.
- Without npm, clone this repo, run `node build.js`, and copy `dist` into your public folder.
- In an Express app, serve it from `node_modules`:

  ```js
  app.use(
    "/halide",
    express.static(
      path.join(__dirname, "node_modules/@wikiportraits/halide/dist"),
    ),
  );
  ```

### Page head

Add the four stylesheets, your own stylesheet, and the Halide script to the page head in this order. The example serves `dist` at `/halide`.

<!-- prettier-ignore -->
```html
<meta>
<link rel="stylesheet" href="/halide/css/tokens.css">
<link rel="stylesheet" href="/halide/css/base.css">
<link rel="stylesheet" href="/halide/css/components.css">
<link rel="stylesheet" href="/halide/css/header-footer.css">
<link rel="stylesheet" href="/css/site.css">
<script src="/halide/js/ui.js" defer></script>
```

Halide draws its icons with `data:` URLs. If your site sends a `Content-Security-Policy` header, add `img-src 'self' data:` to the allowlist.

## Development

The source files are in `src`. Run `npm run build` to create `dist` (the folder published on npm).

`src/css/components.css` lists the files in `src/css/components` (one per component). The build script joins them into `dist/css/components.css`.

On every push to `main`, every version tag, and every merge request, a GitLab pipeline builds the package with `npm pack`. To get the tarball, open the pipeline under Build > Pipelines and download the artifacts from the `package` job.