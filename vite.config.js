import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  base: "/us/",
  build: {
    rollupOptions: {
      input: {
        home: resolve(root, "index.html"),
        login: resolve(root, "login.html"),
        gallery: resolve(root, "gallery.html"),
        birthday: resolve(root, "birthday.html"),
        anniversary: resolve(root, "anniversary.html"),
        music: resolve(root, "music.html"),
        game: resolve(root, "game.html"),
        loveActions: resolve(root, "love-actions.html"),
        settings: resolve(root, "settings.html")
      }
    }
  }
});
