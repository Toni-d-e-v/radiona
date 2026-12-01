/**
 * Every word the landing page says, in English and Croatian. The app itself is
 * in English, so names of things inside it (Private, Client, Settings…) stay
 * as the app shows them.
 */

export type Lang = 'en' | 'hr';

export interface Copy {
  lang: Lang;
  nav: {
    features: string;
    portal: string;
    selfHost: string;
    docs: string;
    other: string;
    otherHref: string;
  };
  hero: {
    title: string;
    lead: string;
    github: string;
    demo: string;
    selfHost: string;
    caption: string;
    windowLabel: string;
  };
  tour: {
    title: string;
    lead: string;
    tiles: Record<
      'docs' | 'portal' | 'files' | 'money' | 'tasks',
      { title: string; body: string; beats: string[] }
    >;
    moreTitle: string;
    more: string[];
    moreLink: string;
  };
  ladder: {
    title: string;
    lead: string;
    who: [string, string, string, string];
    windowLabel: string;
  };
  selfHost: {
    title: string;
    lead: string;
    copy: string;
    copied: string;
    runsTitle: string;
    stack: [string, string, string, string];
    smtp: string;
    freeTitle: string;
    freeBody: string;
    guide: string;
    license: string;
  };
  everything: { title: string; groups: { group: string; items: string[] }[] };
  faq: {
    title: string;
    aside: string;
    asideDemo: string;
    asideDocs: string;
    items: { q: string; a: string }[];
  };
  closing: { title: string; github: string; demo: string; ticker: string[] };
  footer: {
    license: string;
    source: string;
    docs: string;
    issues: string;
    selfHost: string;
    madeBy: string;
  };
}

export const COPY: Record<Lang, Copy> = {
  en: {
    lang: 'en',
    nav: {
      features: 'Features',
      portal: 'Client portal',
      selfHost: 'Self-host',
      docs: 'Docs',
      other: 'Hrvatski',
      otherHref: '/hr',
    },
    hero: {
      title: 'The workshop for your client work.',
      lead: 'Documents your team writes together, tasks, time and invoices, and a portal that shows each client exactly what you choose. Open source, on your own server, free for every agency.',
      github: 'Get it on GitHub',
      demo: 'Try the live demo',
      selfHost: 'Run it yourself',
      caption:
        'Ana writes, Marko files the press kit, Ivana replies from Acme’s portal, and the hours add up to an invoice.',
      windowLabel:
        'radiona in use: Ana writes the launch plan, Marko moves the press kit under brand guidelines, the client comments from the portal, and tracked time becomes ready to invoice.',
    },
    tour: {
      title: 'One place for the whole job, from brief to invoice.',
      lead: 'Agencies usually spread a client across a wiki, a task tool, a time tracker, an invoicing app and a shared drive. radiona keeps them in one project.',
      tiles: {
        docs: {
          title: 'Documents you write together',
          body: 'Live cursors and nested pages. Paste Markdown from anywhere, export it back out.',
          beats: [
            'Paste straight from Notion',
            'Write together, live',
            'Take it back out as Markdown',
          ],
        },
        portal: {
          title: 'Clients see only what you share',
          body: 'Each document says who can read it, checked on the server.',
          beats: [
            'Set a document to Client',
            'It appears in Acme’s portal',
            'Everything else stays shut',
          ],
        },
        files: {
          title: 'Docs that work like a file manager',
          body: 'Filter, drag to nest, drop files in from your desktop.',
          beats: ['Filter by title', 'Drop a .md file onto a folder', 'Open an image in place'],
        },
        money: {
          title: 'Time that turns into invoices',
          body: 'Rates per project. Pick a client and a month; the invoice fills itself, tax and PDF included.',
          beats: ['Stop the timer', 'The invoice fills itself', 'Send it, get paid'],
        },
        tasks: {
          title: 'Tasks the client can act on',
          body: 'Boards per project, My work across all of them, and tasks you share when you need an answer.',
          beats: ['Drag a card to Done', 'The client answers on their task'],
        },
      },
      moreTitle: 'And the parts you’ll use every day',
      more: [
        'Type @ to mention anyone, in comments and in documents',
        'One search over documents, tasks and comments',
        'Public pages on your domain, with password and expiry',
        'Start new projects from templates, five built in',
        'Export documents to Markdown, HTML or PDF',
        'Code from your GitHub repositories in documents, pinned to a commit',
        'Invoices and time reports inside documents, shown to each reader as they may see them',
        'An API and an MCP server, so AI assistants work with your permissions',
      ],
      moreLink: 'Read how it all works in the docs',
    },
    ladder: {
      title: 'Four steps from private to public.',
      lead: 'Everything you make starts with your team. Move it one step at a time when the client should see it, or when the whole world should.',
      who: [
        'Only the person who wrote it.',
        'Everyone on your team working on the project.',
        'Your team, plus the client in their portal.',
        'Anyone with the link. Add a password or an expiry date if you like.',
      ],
      windowLabel:
        'A document moving from private to internal, client and public, and who can open it at each step.',
    },
    selfHost: {
      title: 'Free for every agency. Yours to run.',
      lead: 'Three commands on any machine with Docker and about 2 GB of memory. Your clients, documents and invoices never leave it.',
      copy: 'Copy commands',
      copied: 'Copied',
      runsTitle: 'Everything runs on your server',
      stack: [
        'the app, port 3000',
        'websockets, port 1234',
        'everything you write',
        'disk, or any S3 bucket',
      ],
      smtp: 'Email goes out through your own SMTP.',
      freeTitle: 'No seats. No plans. No trial that ends.',
      freeBody: 'Free under AGPL-3.0, for 3 people or 300. You pay for your server, nothing else.',
      guide: 'Self-hosting guide',
      license: 'Read the license',
    },
    everything: {
      title: 'Everything in the box.',
      groups: [
        {
          group: 'Documents',
          items: [
            'Real-time editing with everyone’s cursor',
            'Pages inside pages, arranged by drag and drop',
            'Markdown paste, import (.md, .mdx, .txt) and export',
            'Export to PDF, code blocks with highlighting',
            'Images, comments and @mentions',
            'Search across documents, tasks and comments',
          ],
        },
        {
          group: 'Clients',
          items: [
            'Client records with contacts, address and tax ID',
            'Invite clients by email to their own portal',
            'Per item visibility, enforced on the server',
            'Public pages with password and expiry',
            'Your logo, your color, your domain',
          ],
        },
        {
          group: 'Tasks and projects',
          items: [
            'Board and list views, assignees, priorities, due dates',
            'My work: your tasks across every project',
            'Templates, five ready to use',
            'Activity log and an inbox for mentions and replies',
          ],
        },
        {
          group: 'Time and invoices',
          items: [
            'Timer or typed hours, like 1:30 or 1.5',
            'Default and per-project hourly rates',
            'Invoices from tracked time, fixed hours or your own lines',
            'Editable drafts, tax, terms and a PDF with your logo',
          ],
        },
        {
          group: 'Running it',
          items: [
            'One Docker Compose file',
            'PostgreSQL 16, your disk or any S3-compatible bucket',
            'Email through your own SMTP server',
            'AGPL-3.0, no account with us, nothing reports back',
          ],
        },
        {
          group: 'Code and AI',
          items: [
            'Link GitHub repositories to a project',
            'Type / to place lines of code, pinned to a commit, with a link to GitHub',
            'Type # to tag a file, commit, pull request or issue',
            'A repository’s docs folder mirrored into pages on every push',
            'Invoices and time reports as blocks in any document',
            'Personal API tokens, a REST API and an MCP server for AI assistants',
          ],
        },
      ],
    },
    faq: {
      title: 'Questions agencies ask.',
      aside:
        'Still deciding? Click around the demo as the agency or as its client. It resets every night.',
      asideDemo: 'Open the demo',
      asideDocs: 'Read the docs',
      items: [
        {
          q: 'Is it really free?',
          a: 'Yes. radiona is open source under AGPL-3.0. Run it for 3 people or 300; there are no seats and no plans. You pay for your own server. If you change radiona and offer it to others over a network, the license asks you to share those changes.',
        },
        {
          q: 'Can a client ever see our internal notes?',
          a: 'Not through radiona. Every read and every change is checked on the server against the item’s visibility and the person’s role, including the live editing server. Hiding a button is never the only thing standing in the way.',
        },
        {
          q: 'Where does our data live?',
          a: 'In your PostgreSQL database and on your disk or your own S3 bucket. Nothing is sent to us. There is no “us” to send it to.',
        },
        {
          q: 'Can one install serve several agencies?',
          a: 'No. Each install is one workspace for one agency. That keeps the permission model simple enough to trust.',
        },
        {
          q: 'Does it collect payments?',
          a: 'No. Invoices are documents: PDF, statuses, totals and tax. How the client pays stays between you and them.',
        },
        {
          q: 'Can AI assistants work in it?',
          a: 'Yes, through the built-in MCP server or the REST API. Each assistant uses a personal token, so it reads and writes exactly what that person may, and a read-only token can’t change anything. radiona itself sends nothing to any AI service.',
        },
      ],
    },
    closing: {
      title: 'Bring your clients into the workshop.',
      github: 'Star it, fork it, run it',
      demo: 'Try the demo',
      ticker: [
        'Ana is writing the launch plan',
        'Marko moved Press kit into Brand guidelines',
        'Ivana approved the homepage copy',
        'INV-0042 was paid',
      ],
    },
    footer: {
      license: 'radiona is free software under AGPL-3.0.',
      source: 'Source code',
      docs: 'Documentation',
      issues: 'Report an issue',
      selfHost: 'Self-hosting guide',
      madeBy: 'Made by',
    },
  },

  hr: {
    lang: 'hr',
    nav: {
      features: 'Mogućnosti',
      portal: 'Portal za klijente',
      selfHost: 'Instalacija',
      docs: 'Dokumentacija',
      other: 'English',
      otherHref: '/',
    },
    hero: {
      title: 'Radionica za posao s klijentima.',
      lead: 'Dokumenti koje tim piše zajedno, zadaci, sati i računi, te portal u kojem svaki klijent vidi točno ono što mu odlučite pokazati. Otvoreni kod, na vašem serveru, besplatno za svaku agenciju.',
      github: 'Preuzmi s GitHuba',
      demo: 'Isprobaj demo',
      selfHost: 'Pokreni sam',
      caption:
        'Ana piše, Marko premješta press kit, Ivana odgovara iz Acmeova portala, a sati se slažu u račun.',
      windowLabel:
        'radiona u radu: Ana piše plan lansiranja, Marko premješta press kit pod smjernice brenda, klijent komentira iz portala, a upisani sati postaju spremni za račun.',
    },
    tour: {
      title: 'Cijeli posao na jednom mjestu, od briefa do računa.',
      lead: 'Agencije jednog klijenta obično razbacaju po wikiju, alatu za zadatke, mjeraču vremena, programu za račune i dijeljenom disku. radiona ih drži u jednom projektu.',
      tiles: {
        docs: {
          title: 'Dokumenti koje pišete zajedno',
          body: 'Kursori uživo i stranice unutar stranica. Zalijepite Markdown s bilo kojeg mjesta i izvezite ga natrag.',
          beats: [
            'Zalijepi ravno iz Notiona',
            'Pišite zajedno, uživo',
            'Izvezi natrag kao Markdown',
          ],
        },
        portal: {
          title: 'Klijenti vide samo ono što podijelite',
          body: 'Svaki dokument kaže tko ga smije čitati, a provjerava se na serveru.',
          beats: [
            'Postavi dokument na Client',
            'Pojavi se u Acmeovu portalu',
            'Sve ostalo ostaje zatvoreno',
          ],
        },
        files: {
          title: 'Dokumenti kao u upravitelju datoteka',
          body: 'Filtrirajte, povucite da ugnijezdite, ispustite datoteke s računala.',
          beats: [
            'Filtriraj po naslovu',
            'Ispusti .md datoteku na mapu',
            'Otvori sliku na licu mjesta',
          ],
        },
        money: {
          title: 'Sati koji postaju računi',
          body: 'Satnice po projektu. Odaberite klijenta i mjesec, a račun se sam popuni, s porezom i PDF-om.',
          beats: ['Zaustavi timer', 'Račun se sam popuni', 'Pošalji ga i naplati'],
        },
        tasks: {
          title: 'Zadaci na koje klijent može odgovoriti',
          body: 'Ploče po projektu, My work preko svih projekata, i zadaci koje podijelite kad trebate odgovor.',
          beats: ['Povuci karticu u Done', 'Klijent odgovori na svoj zadatak'],
        },
      },
      moreTitle: 'I ono što ćete koristiti svaki dan',
      more: [
        'Upišite @ i spomenite bilo koga, u komentarima i dokumentima',
        'Jedna pretraga kroz dokumente, zadatke i komentare',
        'Javne stranice na vašoj domeni, s lozinkom i rokom',
        'Novi projekti iz predložaka, pet ugrađenih',
        'Izvoz dokumenata u Markdown, HTML ili PDF',
        'Kod iz vaših GitHub repozitorija u dokumentima, vezan za commit',
        'Računi i izvještaji o satima unutar dokumenata, svakome onoliko koliko smije vidjeti',
        'API i MCP server, pa AI asistenti rade s vašim ovlastima',
      ],
      moreLink: 'Pročitajte kako sve radi u dokumentaciji',
    },
    ladder: {
      title: 'Četiri koraka od privatnog do javnog.',
      lead: 'Sve što napravite kreće od vašeg tima. Pomičite ga korak po korak kad ga treba vidjeti klijent, ili cijeli svijet.',
      who: [
        'Samo osoba koja ga je napisala.',
        'Svi iz vašeg tima koji rade na projektu.',
        'Vaš tim, plus klijent u svom portalu.',
        'Svatko s linkom. Po želji dodajte lozinku ili datum isteka.',
      ],
      windowLabel:
        'Dokument koji ide od privatnog do internog, klijentskog i javnog, i tko ga u svakom koraku može otvoriti.',
    },
    selfHost: {
      title: 'Besplatno za svaku agenciju. Vaše za pokretanje.',
      lead: 'Tri naredbe na bilo kojem računalu s Dockerom i oko 2 GB memorije. Vaši klijenti, dokumenti i računi nikad ga ne napuštaju.',
      copy: 'Kopiraj naredbe',
      copied: 'Kopirano',
      runsTitle: 'Sve radi na vašem serveru',
      stack: [
        'aplikacija, port 3000',
        'websocketi, port 1234',
        'sve što napišete',
        'disk ili bilo koji S3 bucket',
      ],
      smtp: 'Email ide preko vašeg SMTP-a.',
      freeTitle: 'Bez licenci po korisniku. Bez paketa. Bez probnog roka.',
      freeBody: 'Besplatno pod AGPL-3.0, za 3 osobe ili 300. Plaćate samo svoj server.',
      guide: 'Vodič za instalaciju',
      license: 'Pročitajte licencu',
    },
    everything: {
      title: 'Sve što dobivate.',
      groups: [
        {
          group: 'Dokumenti',
          items: [
            'Uređivanje uživo uz kursore svih sudionika',
            'Stranice unutar stranica, slažu se povlačenjem',
            'Lijepljenje Markdowna, uvoz (.md, .mdx, .txt) i izvoz',
            'Izvoz u PDF, blokovi koda s bojanjem sintakse',
            'Slike, komentari i @spominjanja',
            'Pretraga kroz dokumente, zadatke i komentare',
          ],
        },
        {
          group: 'Klijenti',
          items: [
            'Podaci o klijentu: kontakti, adresa i OIB',
            'Pozivnica emailom u klijentov vlastiti portal',
            'Vidljivost za svaku stavku, provjerena na serveru',
            'Javne stranice s lozinkom i rokom',
            'Vaš logo, vaša boja, vaša domena',
          ],
        },
        {
          group: 'Zadaci i projekti',
          items: [
            'Ploča i popis, zaduženi, prioriteti, rokovi',
            'My work: vaši zadaci iz svih projekata',
            'Predlošci, pet spremnih za upotrebu',
            'Dnevnik aktivnosti i inbox za spominjanja i odgovore',
          ],
        },
        {
          group: 'Sati i računi',
          items: [
            'Timer ili upisani sati, npr. 1:30 ili 1,5',
            'Zadana satnica i satnica po projektu',
            'Računi iz upisanih sati, fiksnih sati ili vlastitih stavki',
            'Nacrti koji se mogu uređivati, porez, rokovi i PDF s logom',
          ],
        },
        {
          group: 'Pokretanje',
          items: [
            'Jedna Docker Compose datoteka',
            'PostgreSQL 16, vaš disk ili bilo koji S3 bucket',
            'Email preko vašeg SMTP servera',
            'AGPL-3.0, bez računa kod nas, ništa se ne javlja natrag',
          ],
        },
        {
          group: 'Kod i AI',
          items: [
            'GitHub repozitoriji povezani s projektom',
            'Upišite / i ubacite linije koda, vezane za commit, s linkom na GitHub',
            'Upišite # i označite datoteku, commit, pull request ili issue',
            'Docs mapa repozitorija preslikana u stranice na svaki push',
            'Računi i izvještaji o satima kao blokovi u bilo kojem dokumentu',
            'Osobni API tokeni, REST API i MCP server za AI asistente',
          ],
        },
      ],
    },
    faq: {
      title: 'Pitanja koja agencije postavljaju.',
      aside:
        'Još razmišljate? Isprobajte demo kao agencija ili kao njezin klijent. Svake noći se vraća na početno stanje.',
      asideDemo: 'Otvori demo',
      asideDocs: 'Pročitaj dokumentaciju',
      items: [
        {
          q: 'Je li stvarno besplatno?',
          a: 'Da. radiona je otvorenog koda pod AGPL-3.0. Koristite je za 3 osobe ili 300, bez licenci po korisniku i bez paketa. Plaćate samo svoj server. Ako radionu izmijenite i nudite je drugima preko mreže, licenca traži da te izmjene podijelite.',
        },
        {
          q: 'Može li klijent ikad vidjeti naše interne bilješke?',
          a: 'Ne kroz radionu. Svako čitanje i svaka promjena provjerava se na serveru prema vidljivosti stavke i ulozi osobe, uključujući server za uređivanje uživo. Skriveni gumb nikad nije jedina zaštita.',
        },
        {
          q: 'Gdje su naši podaci?',
          a: 'U vašoj PostgreSQL bazi i na vašem disku ili vašem S3 bucketu. Ništa se ne šalje nama. Nema „nas“ kojima bi se slalo.',
        },
        {
          q: 'Može li jedna instalacija služiti za više agencija?',
          a: 'Ne. Svaka instalacija je jedan prostor za jednu agenciju. Tako model ovlasti ostaje dovoljno jednostavan da mu se može vjerovati.',
        },
        {
          q: 'Naplaćuje li radiona račune?',
          a: 'Ne. Računi su dokumenti: PDF, statusi, iznosi i porez. Kako vam klijent plaća ostaje između vas i njega.',
        },
        {
          q: 'Mogu li AI asistenti raditi u njoj?',
          a: 'Mogu, preko ugrađenog MCP servera ili REST API-ja. Svaki asistent koristi osobni token, pa čita i piše točno ono što ta osoba smije, a token samo za čitanje ne može ništa promijeniti. Sama radiona ništa ne šalje nijednom AI servisu.',
        },
      ],
    },
    closing: {
      title: 'Uvedite klijente u radionicu.',
      github: 'Pogledaj na GitHubu',
      demo: 'Isprobaj demo',
      ticker: [
        'Ana piše plan lansiranja',
        'Marko je premjestio Press kit u Brand guidelines',
        'Ivana je odobrila tekst za naslovnicu',
        'INV-0042 je plaćen',
      ],
    },
    footer: {
      license: 'radiona je slobodni softver pod AGPL-3.0.',
      source: 'Izvorni kod',
      docs: 'Dokumentacija',
      issues: 'Prijavi problem',
      selfHost: 'Vodič za self-hosting',
      madeBy: 'Izradio',
    },
  },
};
