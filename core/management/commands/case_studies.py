"""Fill the project case studies (text, features, screenshots). Only fills what is empty; safe to run twice.
Results stay empty until there are real numbers to show."""
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand

from core.models import Project, ProjectFeature

SEED = Path(settings.BASE_DIR) / "static" / "seed" / "case"

CASES = {
    "church-ticketing-system": dict(
        client_en="A church in Likasi, DRC", client_fr="Une église à Likasi, RDC", year=2026,
        role_en="Design, full-stack development and hosting", role_fr="Design, développement full-stack et hébergement",
        problem_en="The church needed to sell tickets for its Praise and Agape evening online, take payment by M-Pesa and Airtel Money, and stop copied or shared tickets at the door.",
        problem_fr="L'église devait vendre en ligne les billets de sa Soirée de Louange et Agape, encaisser par M-Pesa et Airtel Money, et bloquer à l'entrée les billets copiés ou partagés.",
        flow_en="Choose a ticket type and how many\nPay by M-Pesa or Airtel Money and send the payment message\nStaff check the payment in the dashboard\nThe buyer gets a PDF ticket with a single-use QR code\nAt the door, a phone scans it; a second scan is refused",
        flow_fr="Choisir le type de billet et la quantité\nPayer par M-Pesa ou Airtel Money et envoyer le message de paiement\nL'équipe vérifie le paiement dans le tableau de bord\nL'acheteur reçoit un billet PDF avec un QR code à usage unique\nÀ l'entrée, un téléphone le scanne ; un second scan est refusé",
        long="church-long.webp",
        features=[
            ("Online booking", "Réservation en ligne", "Two ticket types with their price in Congolese francs, the number of places, and the name on each ticket.", "Deux types de billets avec leur prix en francs congolais, le nombre de places et le nom sur chaque billet.", "church-booking.webp"),
            ("Mobile Money payments, checked", "Paiements Mobile Money vérifiés", "Each order waits until staff approve the M-Pesa or Airtel Money payment, so no ticket is issued unpaid.", "Chaque commande attend que l'équipe valide le paiement M-Pesa ou Airtel Money : aucun billet n'est émis sans paiement.", "church-orders.webp"),
            ("PDF tickets with QR codes", "Billets PDF avec QR code", "Buyers find their tickets again with their name and WhatsApp number, and download each one as a PDF.", "Les acheteurs retrouvent leurs billets avec leur nom et leur numéro WhatsApp, et téléchargent chacun en PDF.", "church-mytickets.webp"),
            ("Door scanner on a phone", "Scanner d'entrée sur téléphone", "Door staff scan with the phone camera. A ticket opens the door once; a second scan shows “already used”, and every scan is logged.", "L'équipe scanne avec la caméra du téléphone. Un billet n'ouvre la porte qu'une fois ; un second scan affiche « déjà utilisé », et chaque scan est enregistré.", "church-scanner.webp"),
            ("Organiser dashboard", "Tableau de bord organisateur", "Events, orders, revenue and places left on one screen, with door-staff accounts and a printable door list.", "Événements, commandes, recettes et places restantes sur un écran, avec les comptes du personnel et une liste d'entrée imprimable.", "church-dashboard.webp"),
        ],
    ),
    "cake-catalogue-and-dashboard": dict(
        client_en="A cake maker in Likasi, DRC", client_fr="Une pâtissière à Likasi, RDC", year=2026,
        role_en="Design and full-stack development", role_fr="Design et développement full-stack",
        problem_en="The cake maker showed her cakes and took orders only through WhatsApp messages. Customers needed one place to see every cake before ordering.",
        problem_fr="La pâtissière montrait ses gâteaux et prenait les commandes uniquement par WhatsApp. Les clients avaient besoin d'un endroit pour voir tous les gâteaux avant de commander.",
        flow_en="Browse the catalogue and filter by occasion\nOpen a cake: photos, price and details\nTap Order on WhatsApp: the message is already written\nThe cake maker confirms the order on WhatsApp",
        flow_fr="Parcourir le catalogue et filtrer par occasion\nOuvrir un gâteau : photos, prix et détails\nToucher Commander sur WhatsApp : le message est déjà écrit\nLa pâtissière confirme la commande sur WhatsApp",
        long="milady-long.webp",
        features=[
            ("Cake catalogue", "Catalogue de gâteaux", "Search, filter by occasion and sort every cake, with its price in Congolese francs.", "Recherche, filtre par occasion et tri de tous les gâteaux, avec leur prix en francs congolais.", "milady-catalogue.webp"),
            ("One-tap WhatsApp orders", "Commande WhatsApp en un geste", "Each cake page opens WhatsApp with a message that names the cake, so the order arrives ready to confirm.", "Chaque page ouvre WhatsApp avec un message qui nomme le gâteau : la commande arrive prête à confirmer.", "milady-cake.webp"),
            ("Made for phones", "Pensé pour le téléphone", "Most customers order from a phone, so the site is built for small screens and mobile data first.", "La plupart des clients commandent depuis un téléphone : le site est conçu d'abord pour les petits écrans et les données mobiles.", "milady-phone.webp"),
            ("Owner dashboard", "Tableau de bord de la gérante", "The owner adds cakes and photos, answers enquiries and edits the website text herself, in French and English.", "La gérante ajoute gâteaux et photos, répond aux demandes et modifie les textes du site elle-même, en français et en anglais.", ""),
        ],
    ),
    "cake-shop-with-mobile-money": dict(
        client_en="A cake maker in Kinshasa, DRC", client_fr="Une pâtissière à Kinshasa, RDC", year=2026,
        role_en="Design and full-stack development", role_fr="Design et développement full-stack",
        problem_en="A cake maker in Kinshasa wants customers to order and pay online instead of arranging everything by message.",
        problem_fr="Une pâtissière de Kinshasa veut que ses clients commandent et paient en ligne au lieu de tout organiser par message.",
        flow_en="Choose cakes and add them to the cart\nPick a delivery zone and a date\nPay by Mobile Money\nThe shop prepares and delivers the order",
        flow_fr="Choisir les gâteaux et les ajouter au panier\nChoisir une zone de livraison et une date\nPayer par Mobile Money\nLa boutique prépare et livre la commande",
        long="", features=[],
    ),
}


def attach(obj, field, name):
    src = SEED / name
    if name and src.exists() and not getattr(obj, field):
        with src.open("rb") as fh:
            getattr(obj, field).save(name, File(fh), save=False)


class Command(BaseCommand):
    def handle(self, *args, **opts):
        for slug, data in CASES.items():
            p = Project.objects.filter(slug=slug).first()
            if not p:
                self.stdout.write(f"skip {slug}: no project with that address")
                continue
            for key in ["client_en", "client_fr", "year", "role_en", "role_fr", "problem_en", "problem_fr", "flow_en", "flow_fr"]:
                if not getattr(p, key):
                    setattr(p, key, data[key])
            attach(p, "screenshot_long", data["long"])
            p.save()
            if not p.features.exists():
                for i, (te, tf, xe, xf, img) in enumerate(data["features"]):
                    f = ProjectFeature(project=p, title_en=te, title_fr=tf, text_en=xe, text_fr=xf, order=i)
                    attach(f, "image", img)
                    f.save()
            self.stdout.write(f"{slug}: {p.features.count()} features")
        self.stdout.write(self.style.SUCCESS("Case studies ready."))
