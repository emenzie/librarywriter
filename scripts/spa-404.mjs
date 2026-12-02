// GitHub Pages has no server-side routing: it serves 404.html for any unknown path.
// Copying the app's index.html there lets links like /librarywriter/library load the app.
import { copyFileSync } from 'node:fs';
copyFileSync('dist/index.html', 'dist/404.html');
console.log('spa-404: dist/404.html written');
