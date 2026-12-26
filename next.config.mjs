/** @type {import('next').NextConfig} */
const nextConfig = {
  /* The 3D models (~6MB) were served with max-age=0, so every visit re-checked
     each file before the figure could appear. They change rarely: cache them
     for 30 days. If a model is ever replaced, give it a new file name (or
     expect returning visitors to see the old one for up to 30 days). */
  async headers() {
    return [
      {
        source: "/models/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
