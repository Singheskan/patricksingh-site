three.min.js: three.js 0.187.0 (MIT, see three-LICENSE.txt), only the parts scene.js uses.
Rebuilt from three-entry.js (in the source only, not published) with:
  npm pack three@0.187.0 && tar xzf three-0.187.0.tgz && mkdir -p node_modules && cp -R package node_modules/three
  npx esbuild three-entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=three.min.js
