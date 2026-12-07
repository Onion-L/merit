// The one page of the site: the app writing a résumé, then what is worth knowing about it.
import { createFileRoute } from "@tanstack/react-router";
import { DownloadCta } from "../components/DownloadCta";
import { Features } from "../components/Features";
import { Footer } from "../components/Footer";
import { Hero } from "../components/Hero";
import { Pillars } from "../components/Pillars";
import { Templates } from "../components/Templates";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <main>
      <Hero />
      <Pillars />
      <Templates />
      <Features />
      <DownloadCta />
      <Footer />
    </main>
  );
}
