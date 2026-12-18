export default {
  build: {
    rollupOptions: {
      output: {
        entryFileNames: "assets/index-[hash].js",
        chunkFileNames: "assets/z-[name]-[hash].js",
      },
    },
  },
};
