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

Add the Halide stylesheet, your own stylesheet, and the Halide script to the page head in this order. The example serves `dist` at `/halide`.

The `color-scheme` meta tag should be used to indicate to the browser that the page supports both light and dark themes.

<!-- prettier-ignore -->
```html
<meta>
<meta name="color-scheme" content="light dark">
<link rel="stylesheet" href="/halide/css/halide.css">
<link rel="stylesheet" href="/css/site.css">
<script src="/halide/js/ui.js" defer></script>
```

Halide draws its icons with `data:` URLs. If your site sends a `Content-Security-Policy` header, add `img-src 'self' data:` to the allowlist.

## Development

The source files are in `src`. Run `npm run build` to create `dist` (the folder published on npm).

`src/css/components.css` lists the files in `src/css/components` (one per component). The build script joins them into `dist/css/components.css`, and joins that file with `tokens.css`, `base.css`, and `header-footer.css` into `dist/css/halide.css`.

`docs/components.html` lists the files in `docs/components` (one per documentation page). The build script joins them into `components.html`.