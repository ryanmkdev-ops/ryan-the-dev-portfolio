"""Fill the database with the starting content. Safe to run again: it only adds what is missing."""
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand

from core.models import FAQ, ProcessStep, Project, Service, SiteSettings, Skill, Stat

SEED = Path(settings.BASE_DIR) / "static" / "seed"

ABOUT_EN = (
    "I've been hooked on technology since I was a kid. Not just using it, but wanting to build "
    "my own systems that thousands of people would rely on every day.\n\n"
    "Today I'm a student and freelance full-stack developer based in Zambia, working with clients "
    "in Zambia, the DRC and anywhere remote. I build websites, web apps and Flutter mobile apps, "
    "with Django on the back end and React on the front.\n\n"
    "My first live product is a ticketing system for a church event in Likasi: online booking, "
    "PDF tickets and a phone scanner that rejects any ticket used twice."
)
ABOUT_FR = (
    "La technologie me passionne depuis l'enfance. Pas seulement pour l'utiliser : je voulais "
    "construire mes propres systèmes, utilisés chaque jour par des milliers de personnes.\n\n"
    "Aujourd'hui, je suis étudiant et développeur full-stack freelance basé en Zambie. Je travaille "
    "avec des clients en Zambie, en RDC et partout à distance. Je crée des sites, des applications web "
    "et des applications mobiles Flutter, avec Django côté serveur et React côté interface.\n\n"
    "Mon premier produit en ligne est une billetterie pour un événement d'église à Likasi : réservation "
    "en ligne, billets PDF et un scanner sur téléphone qui refuse tout billet utilisé deux fois."
)

SERVICES = [
    ("web", "Websites", "Sites web",
     "Business and showcase sites that load fast on mobile data and are easy to update.",
     "Sites vitrines et professionnels, rapides sur données mobiles et faciles à modifier."),
    ("app", "Web apps", "Applications web",
     "Dashboards, management tools and platforms built around how your business works.",
     "Tableaux de bord, outils de gestion et plateformes pensés pour votre activité."),
    ("mobile", "Mobile apps", "Applications mobiles",
     "Android and iOS apps from one Flutter codebase, connected to your own back end.",
     "Applications Android et iOS avec Flutter, connectées à votre propre serveur."),
    ("pay", "Payment integration", "Intégration de paiements",
     "Accept Mobile Money and Visa on your site or app, with clear records of every sale.",
     "Acceptez Mobile Money et Visa sur votre site ou application, avec un suivi de chaque vente."),
    ("ticket", "Ticketing & booking", "Billetterie & réservations",
     "Online booking, PDF tickets with QR codes and a scanner app for the door.",
     "Réservation en ligne, billets PDF avec QR code et scanner pour l'entrée."),
    ("more", "And more", "Et plus encore",
     "Got something else in mind? If it runs on the web or a phone, let's talk.",
     "Vous avez autre chose en tête ? Si ça tourne sur le web ou un téléphone, parlons-en."),
]

STEPS = [
    ("Discuss", "Échanger", "We talk about your idea, your users and your budget. You get a free quote.",
     "On parle de votre idée, de vos utilisateurs et de votre budget. Devis gratuit."),
    ("Design", "Concevoir", "I sketch the screens in Figma so you see the product before it's built.",
     "Je dessine les écrans sur Figma pour que vous voyiez le produit avant qu'il soit construit."),
    ("Build", "Développer", "Clear updates: you see progress every week, not just at the end.",
     "Des points réguliers : vous voyez l'avancement chaque semaine, pas seulement à la fin."),
    ("Deliver", "Livrer", "Launch on your domain, in your name, with a walkthrough of your dashboard.",
     "Mise en ligne sur votre domaine, à votre nom, avec une prise en main de votre tableau de bord."),
    ("Support", "Suivre", "Optional paid maintenance keeps it updated, backed up and running.",
     "Une maintenance payante en option garde votre produit à jour, sauvegardé et en ligne."),
]

STATS = [
    ("2", "products shipped", "produits livrés"),
    ("ZM·CD", "Zambia & DRC", "Zambie & RDC"),
    ("24h", "reply time", "délai de réponse"),
    ("EN·FR", "bilingual service", "service bilingue"),
]

FAQS = [
    ("How much does a website cost?", "Combien coûte un site web ?",
     "It depends on the features. Tell me your idea and I'll send a free quote within 24 hours.",
     "Cela dépend des fonctionnalités. Décrivez-moi votre idée et je vous envoie un devis gratuit sous 24 h."),
    ("How long does it take?", "Combien de temps faut-il ?",
     "We agree on it together before we start, with a date for each stage.",
     "Nous le fixons ensemble avant de commencer, avec une date pour chaque étape."),
    ("How do I pay?", "Comment je paie ?",
     "Mobile Money or Visa: a deposit to start, the rest on delivery.",
     "Mobile Money ou Visa : un acompte pour démarrer, le reste à la livraison."),
    ("Do I need a domain and hosting?", "Ai-je besoin d'un nom de domaine et d'un hébergement ?",
     "Yes, and I can set both up for you, registered in your name.",
     "Oui, et je peux m'en occuper pour vous, enregistrés à votre nom."),
    ("Can I update the content myself?", "Puis-je modifier le contenu moi-même ?",
     "Yes. You get a simple dashboard to edit text, photos and products.",
     "Oui. Vous recevez un tableau de bord simple pour modifier textes, photos et produits."),
    ("Do you work outside Zambia?", "Travaillez-vous hors de Zambie ?",
     "Yes: Zambia, the DRC and anywhere remote, in English or French.",
     "Oui : Zambie, RDC et partout à distance, en anglais ou en français."),
    ("What happens after delivery?", "Que se passe-t-il après la livraison ?",
     "Paid maintenance plans cover updates, fixes, backups and hosting help.",
     "Des forfaits de maintenance payants couvrent mises à jour, corrections, sauvegardes et hébergement."),
    ("Will it work on phones?", "Est-ce que ça marche sur téléphone ?",
     "Every project is built mobile-first and tested on low-cost phones.",
     "Chaque projet est conçu d'abord pour le mobile et testé sur des téléphones d'entrée de gamme."),
]

SKILLS = {
    "front": ["HTML", "CSS", "JavaScript", "React"],
    "back": ["Django", "FastAPI", "PostgreSQL"],
    "mobile": ["Flutter"],
    "tools": ["Git", "Linux", "Figma", "Mobile Money", "Visa payments"],
}

PROJECTS = [
    dict(title="Church Ticketing", featured=True, order=1, country="CD", status="live",
         url="https://rysukuna.pythonanywhere.com/",
         kind_en="Ticketing system", kind_fr="Billetterie en ligne",
         summary_en="Online booking for a worship and dinner evening: two ticket types, PDF tickets with single-use QR codes, and a phone-camera scanner at the door that refuses any ticket used twice.",
         summary_fr="Réservation en ligne pour une soirée de louange et agape : deux types de billets, billets PDF avec QR code à usage unique, et un scanner sur téléphone qui refuse tout billet déjà utilisé.",
         tags="Django, QR codes, PDF tickets, Scanner, Admin dashboard", image="church.webp"),
    dict(title="Milady Made By Star", order=2, country="CD", status="live", url="",
         kind_en="Bakery website + dashboard", kind_fr="Site de pâtisserie + tableau de bord",
         summary_en="Showcase site for a custom cake maker: a searchable cake catalogue, one-tap WhatsApp ordering, and a dashboard where the owner manages cakes, enquiries and reviews.",
         summary_fr="Site vitrine pour une pâtissière sur mesure : catalogue de gâteaux avec recherche, commande en un clic sur WhatsApp, et un tableau de bord pour gérer gâteaux, demandes et avis.",
         tags="Django, Tailwind, PostgreSQL, EN/FR, WhatsApp", image="milady.webp"),
    dict(title="Cake Shop E-commerce", order=3, country="CD", status="soon", url="",
         kind_en="Online shop", kind_fr="Boutique en ligne",
         summary_en="A full online store for a cake maker in Kinshasa, with cart, delivery zones and mobile payments.",
         summary_fr="Une boutique en ligne complète pour une pâtissière à Kinshasa, avec panier, zones de livraison et paiement mobile.",
         tags="Django, E-commerce, Mobile Money", image=""),
]


def attach(obj, field, filename):
    src = SEED / filename
    if filename and src.exists() and not getattr(obj, field):
        with src.open("rb") as fh:
            getattr(obj, field).save(filename, File(fh), save=True)


class Command(BaseCommand):
    help = "Create the starting content (settings, projects, services, FAQ…)."

    def handle(self, *args, **opts):
        s = SiteSettings.load()
        if not s.about_en:
            s.hero_sub_en, s.hero_sub_fr = "", ""
            s.about_en, s.about_fr = ABOUT_EN, ABOUT_FR
            s.value_en = "Clear updates: you see progress every week, not just at the end."
            s.value_fr = "Des points réguliers : vous voyez l'avancement chaque semaine, pas seulement à la fin."
            s.email = "ryanmkdev@gmail.com"
            s.whatsapp = "+260965546355"
            s.github = "https://github.com/ryanmkdev-ops"
            s.instagram = "https://www.instagram.com/ry_sukuna/"
            s.tiktok = "https://www.tiktok.com/@the_sukunaofficial"
            s.save()
        attach(s, "portrait", "portrait.webp")

        if not Service.objects.exists():
            for i, (icon, te, tf, xe, xf) in enumerate(SERVICES):
                Service.objects.create(icon=icon, title_en=te, title_fr=tf, text_en=xe, text_fr=xf, order=i)
        if not ProcessStep.objects.exists():
            for i, (te, tf, xe, xf) in enumerate(STEPS):
                ProcessStep.objects.create(title_en=te, title_fr=tf, text_en=xe, text_fr=xf, order=i)
        if not Stat.objects.exists():
            for i, (v, le, lf) in enumerate(STATS):
                Stat.objects.create(value=v, label_en=le, label_fr=lf, order=i)
        if not FAQ.objects.exists():
            for i, (qe, qf, ae, af) in enumerate(FAQS):
                FAQ.objects.create(question_en=qe, question_fr=qf, answer_en=ae, answer_fr=af, order=i)
        if not Skill.objects.exists():
            for group, names in SKILLS.items():
                for i, name in enumerate(names):
                    Skill.objects.create(name=name, group=group, order=i)
        if not Project.objects.exists():
            for data in PROJECTS:
                image = data.pop("image")
                p = Project.objects.create(**data)
                attach(p, "image", image)
        self.stdout.write(self.style.SUCCESS("Seed content ready."))
