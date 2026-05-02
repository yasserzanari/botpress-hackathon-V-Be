export function demoPageHtml() {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>WebsiteGenerator — Demo</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-slate-950 text-white">
  <div class="max-w-5xl mx-auto px-6 py-10">
    <div class="flex items-center justify-between gap-6">
      <div>
        <div class="text-sm text-white/60">Hackathon Demo</div>
        <h1 class="text-3xl font-semibold tracking-tight mt-1">WebsiteGenerator</h1>
        <p class="text-white/70 mt-2">Colle ton JSON final, clique “Generate Website”, puis ouvre le preview ou télécharge le ZIP.</p>
      </div>
      <div class="hidden sm:block">
        <div class="rounded-2xl bg-white/5 ring-1 ring-white/10 px-5 py-3">
          <div class="text-xs text-white/60">Endpoints</div>
          <div class="text-sm text-white/80 mt-1">POST /api/generate-website</div>
          <div class="text-sm text-white/80">GET /preview/:projectId</div>
          <div class="text-sm text-white/80">GET /download/:projectId</div>
        </div>
      </div>
    </div>

    <div class="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="rounded-3xl bg-white/5 ring-1 ring-white/10 p-5">
        <div class="text-sm text-white/70 font-semibold">Input JSON</div>
        <textarea id="payload" class="mt-3 w-full h-[420px] rounded-2xl bg-slate-900/60 ring-1 ring-white/10 p-4 text-xs text-white/80 font-mono outline-none focus:ring-white/20"></textarea>
        <div class="mt-4 flex items-center gap-3">
          <button id="btn" class="inline-flex items-center justify-center rounded-2xl px-5 py-3 font-semibold bg-white text-slate-950 hover:bg-white/90 transition">
            Generate Website
          </button>
          <div id="status" class="text-sm text-white/60"></div>
        </div>
        <div class="mt-3 text-xs text-white/50">
          Astuce: les assets acceptent des <span class="text-white/70">chemins locaux</span> ou des <span class="text-white/70">URLs HTTPS</span> (téléchargées automatiquement dans le dossier du projet).
        </div>
      </div>

      <div class="rounded-3xl bg-white/5 ring-1 ring-white/10 p-5">
        <div class="text-sm text-white/70 font-semibold">Résultat</div>
        <div class="mt-3 space-y-3">
          <div class="rounded-2xl bg-slate-900/50 ring-1 ring-white/10 p-4">
            <div class="text-xs text-white/50">Preview</div>
            <a id="preview" class="text-sm text-cyan-300 hover:text-cyan-200 transition break-all" href="#" target="_blank">—</a>
          </div>
          <div class="rounded-2xl bg-slate-900/50 ring-1 ring-white/10 p-4">
            <div class="text-xs text-white/50">Download ZIP</div>
            <a id="download" class="text-sm text-emerald-300 hover:text-emerald-200 transition break-all" href="#" target="_blank">—</a>
          </div>
          <div class="rounded-2xl bg-slate-900/50 ring-1 ring-white/10 p-4">
            <div class="text-xs text-white/50">Quality report</div>
            <pre id="quality" class="text-xs text-white/70 whitespace-pre-wrap"></pre>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const el = (id) => document.getElementById(id);
    const status = (s) => el('status').textContent = s;
    const btn = el('btn');

    const sample = {
      business: {
        name: "Notion",
        tagline: "Le workspace où équipes et projets avancent ensemble",
        industry: "Productivité",
        tone: "premium"
      },
      content: {
        sections: {
          hero: {
            headline: "Centralise docs, bases et workflows — sans perdre la clarté",
            subheadline:
              "Une page de vente orientée conversion: navigation claire, preuves, et CTA au bon moment — parfait pour une suite comme Notion.",
            primaryCta: "Essayer Notion",
            secondaryCta: "Voir une démo"
          },
          valueProps: [
            { title: "Tout au même endroit", description: "Notes, bases de données et projets reliés pour éviter la dispersion." },
            { title: "Collaboration fluide", description: "Commentaires, mentions et permissions sans friction." },
            { title: "Automatisations utiles", description: "Réduisez les tâches répétitives avec des workflows simples." }
          ],
          benefits: [
            { title: "Moins de context-switching", description: "Passez de la stratégie à l’exécution sans changer d’outil." },
            { title: "Templates qui accélèrent", description: "Démarrez vite avec des structures éprouvées." },
            { title: "Visibilité pour les équipes", description: "Suivez avancement, priorités et décisions." },
            { title: "Mobile-first", description: "Une expérience lisible et actionnable sur petit écran." },
            { title: "Intégrations", description: "Branchez vos outils pour garder un flux continu." },
            { title: "Scalable", description: "Du petit projet aux équipes qui grandissent." }
          ],
          products: [
            { title: "Docs & wikis", description: "Une source de vérité vivante, toujours à jour." },
            { title: "Bases relationnelles", description: "Structurez vos données comme vous pensez." },
            { title: "Vues multiples", description: "Tableaux, kanban, calendrier: même dataset, autres angles." }
          ],
          testimonials: [
            {
              quote:
                "Notion nous a aidés à aligner marketing et produit: une page = une décision.",
              name: "Sarah K.",
              title: "VP Marketing"
            },
            {
              quote: "On a réduit les allers-retours grâce aux bases et aux templates.",
              name: "Marc L.",
              title: "Ops Lead"
            },
            {
              quote: "La clarté du workspace change complètement la vitesse d’exécution.",
              name: "Anaïs R.",
              title: "CEO"
            }
          ],
          cta: {
            headline: "Prêt à tester Notion avec une landing premium ?",
            subheadline: "Collez ton JSON: en quelques secondes tu obtiens preview + ZIP.",
            button: "Lancer une campagne"
          }
        }
      },
      assets: {
        logo: {
          path: "https://upload.wikimedia.org/wikipedia/commons/e/e9/Notion-logo.svg",
          alt: "Logo Notion (Wikimedia Commons)"
        },
        hero: {
          path: "https://upload.wikimedia.org/wikipedia/commons/0/03/Staff_meeting.jpg",
          alt: "Réunion avec ordinateurs portables (Robert Scoble, CC BY 2.0 via Wikimedia Commons)"
        },
        gallery: [
          {
            path: "https://upload.wikimedia.org/wikipedia/commons/1/1b/Working_in_an_office_%284903287151%29.jpg",
            alt: "Bureau / travail en équipe (domaine public via Wikimedia Commons)"
          },
          {
            path: "https://upload.wikimedia.org/wikipedia/commons/f/fe/Working_in_an_office_%28St_Stephens%29_%284903289115%29.jpg",
            alt: "Bureau / travail en équipe (domaine public via Wikimedia Commons)"
          }
        ]
      }
    };
    el('payload').value = JSON.stringify(sample, null, 2);

    btn.addEventListener('click', async () => {
      status("Génération en cours…");
      btn.disabled = true;
      el('quality').textContent = "";
      try {
        const payload = JSON.parse(el('payload').value);
        const r = await fetch('/api/generate-website', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data?.error || 'Erreur');
        el('preview').href = data.previewUrl;
        el('preview').textContent = location.origin + data.previewUrl;
        el('download').href = data.downloadUrl;
        el('download').textContent = location.origin + data.downloadUrl;
        el('quality').textContent = JSON.stringify(data.qualityReport, null, 2);
        status("OK");
      } catch (e) {
        status(String(e.message || e));
      } finally {
        btn.disabled = false;
      }
    });
  </script>
</body>
</html>`
}

