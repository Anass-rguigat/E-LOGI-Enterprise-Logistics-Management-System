package com.company.application.attestation;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

import org.springframework.stereotype.Component;

import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Image;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.lowagie.text.pdf.draw.LineSeparator;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.hr.Employee;
import com.company.application.warehouse.Organisation;

@Component
public class AttestationPdfGenerator {

    private static final Locale FR = Locale.FRANCE;
    private static final DateTimeFormatter DATE_FR =
            DateTimeFormatter.ofPattern("d MMMM yyyy", FR);

    private final Font fontOrgName;
    private final Font fontOrgMeta;
    private final Font fontTitle;
    private final Font fontBody;
    private final Font fontBodyBold;
    private final Font fontSmall;
    private final Font fontLabel;

    public AttestationPdfGenerator() {
        FontFactory.registerDirectories();
        fontOrgName = FontFactory.getFont(FontFactory.TIMES_BOLD, 14);
        fontOrgMeta = FontFactory.getFont(FontFactory.TIMES_ROMAN, 9);
        fontTitle = FontFactory.getFont(FontFactory.TIMES_BOLD, 15);
        fontBody = FontFactory.getFont(FontFactory.TIMES_ROMAN, 11);
        fontBodyBold = FontFactory.getFont(FontFactory.TIMES_BOLD, 11);
        fontSmall = FontFactory.getFont(FontFactory.TIMES_ROMAN, 9);
        fontLabel = FontFactory.getFont(FontFactory.TIMES_BOLD, 10);
    }

    public byte[] generate(AttestationDocumentContext ctx) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4, 54, 54, 48, 50);
            PdfWriter.getInstance(document, out);
            document.open();

            addLetterhead(document, ctx);
            addAdministrativeHeader(document, ctx);
            addTitle(document, ctx.type().getTitle().toUpperCase(FR));
            addBody(document, ctx);
            addClosing(document, ctx);
            addSignatureBlock(document, ctx);

            document.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new ApplicationException(
                    ErrorCode.INTERNAL_ERROR,
                    "Failed to generate attestation PDF",
                    org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                    ex
            );
        }
    }

    private void addLetterhead(Document document, AttestationDocumentContext ctx) throws Exception {
        Organisation org = ctx.organisation();
        PdfPTable table = new PdfPTable(2);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{22f, 78f});

        PdfPCell logoCell = new PdfPCell();
        logoCell.setBorder(Rectangle.NO_BORDER);
        logoCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
        logoCell.setPaddingRight(8);
        if (ctx.organisationLogo() != null && ctx.organisationLogo().length > 0) {
            try {
                Image logo = Image.getInstance(ctx.organisationLogo());
                logo.scaleToFit(72, 72);
                logoCell.addElement(logo);
            } catch (Exception ignored) {
                logoCell.addElement(new Paragraph("", fontOrgMeta));
            }
        }
        table.addCell(logoCell);

        Paragraph orgBlock = new Paragraph();
        orgBlock.setLeading(13);
        orgBlock.add(new Chunk(displayOrgName(org) + "\n", fontOrgName));
        if (notBlank(org.getTradeName())
                && notBlank(org.getLegalName())
                && !org.getTradeName().trim().equalsIgnoreCase(org.getLegalName().trim())) {
            orgBlock.add(new Chunk(org.getTradeName().trim() + "\n", fontOrgMeta));
        }
        String address = formatAddress(org);
        if (!address.isBlank()) {
            orgBlock.add(new Chunk(address + "\n", fontOrgMeta));
        }
        String ids = formatOrgIds(org);
        if (!ids.isBlank()) {
            orgBlock.add(new Chunk(ids + "\n", fontOrgMeta));
        }
        String contact = formatContact(org);
        if (!contact.isBlank()) {
            orgBlock.add(new Chunk(contact, fontOrgMeta));
        }
        PdfPCell infoCell = new PdfPCell();
        infoCell.setBorder(Rectangle.NO_BORDER);
        infoCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
        infoCell.addElement(orgBlock);
        table.addCell(infoCell);

        document.add(table);
        document.add(Chunk.NEWLINE);
        LineSeparator line = new LineSeparator();
        line.setLineWidth(1.2f);
        document.add(line);
        LineSeparator thin = new LineSeparator();
        thin.setLineWidth(0.4f);
        thin.setOffset(-2);
        document.add(thin);
        document.add(Chunk.NEWLINE);
    }

    private void addAdministrativeHeader(Document document, AttestationDocumentContext ctx) throws Exception {
        PdfPTable meta = new PdfPTable(2);
        meta.setWidthPercentage(100);
        meta.setWidths(new float[]{55f, 45f});
        meta.setSpacingBefore(4);
        meta.setSpacingAfter(8);

        Paragraph left = new Paragraph();
        left.setLeading(13);
        left.add(new Chunk("N/Réf. : ", fontLabel));
        left.add(new Chunk(ctx.reference() + "\n", fontBody));
        left.add(new Chunk("Objet : ", fontLabel));
        left.add(new Chunk(ctx.type().getTitle(), fontBody));
        PdfPCell leftCell = new PdfPCell(left);
        leftCell.setBorder(Rectangle.NO_BORDER);
        leftCell.setPadding(2);
        meta.addCell(leftCell);

        String place = firstNonBlank(ctx.issuePlace(), ctx.warehouseCity(), "……………………");
        Paragraph right = new Paragraph();
        right.setLeading(13);
        right.setAlignment(Element.ALIGN_RIGHT);
        right.add(new Chunk(place + ", le " + formatDate(ctx.issueDate()), fontBody));
        PdfPCell rightCell = new PdfPCell(right);
        rightCell.setBorder(Rectangle.NO_BORDER);
        rightCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
        rightCell.setVerticalAlignment(Element.ALIGN_TOP);
        rightCell.setPadding(2);
        meta.addCell(rightCell);

        document.add(meta);
    }

    private void addTitle(Document document, String title) throws Exception {
        Paragraph p = new Paragraph(title, fontTitle);
        p.setAlignment(Element.ALIGN_CENTER);
        p.setSpacingBefore(6);
        p.setSpacingAfter(4);
        document.add(p);
        LineSeparator underline = new LineSeparator();
        underline.setPercentage(42f);
        underline.setAlignment(Element.ALIGN_CENTER);
        underline.setLineWidth(0.8f);
        document.add(underline);
        document.add(Chunk.NEWLINE);
    }

    private void addBody(Document document, AttestationDocumentContext ctx) throws Exception {
        Paragraph salutation = new Paragraph("À qui de droit,", fontBody);
        if (notBlank(ctx.payload().destinataire())
                && !"à qui de droit".equalsIgnoreCase(ctx.payload().destinataire().trim())) {
            salutation = new Paragraph(ctx.payload().destinataire().trim() + ",", fontBody);
        }
        salutation.setSpacingAfter(12);
        document.add(salutation);

        Paragraph intro = new Paragraph();
        intro.setAlignment(Element.ALIGN_JUSTIFIED);
        intro.setLeading(17);
        intro.setFirstLineIndent(28);
        intro.setSpacingAfter(12);
        intro.add(new Chunk("Je soussigné(e), ", fontBody));
        intro.add(new Chunk(signatoryName(ctx), fontBodyBold));
        if (notBlank(signatoryTitle(ctx))) {
            intro.add(new Chunk(", agissant en qualité de ", fontBody));
            intro.add(new Chunk(signatoryTitle(ctx), fontBodyBold));
        }
        intro.add(new Chunk(", représentant(e) la société ", fontBody));
        intro.add(new Chunk(displayOrgName(ctx.organisation()), fontBodyBold));
        intro.add(new Chunk(", certifie et atteste par la présente que :", fontBody));
        document.add(intro);

        Paragraph content = new Paragraph();
        content.setAlignment(Element.ALIGN_JUSTIFIED);
        content.setLeading(17);
        content.setFirstLineIndent(28);
        content.setSpacingAfter(10);
        content.add(bodyForType(ctx));
        document.add(content);

        if (notBlank(ctx.warehouseName())) {
            Paragraph site = new Paragraph();
            site.setAlignment(Element.ALIGN_JUSTIFIED);
            site.setLeading(16);
            site.setFirstLineIndent(28);
            site.setSpacingAfter(8);
            site.add(new Chunk("Lieu d'affectation : ", fontBodyBold));
            site.add(new Chunk(ctx.warehouseName(), fontBody));
            if (notBlank(ctx.warehouseCity())) {
                site.add(new Chunk(" (" + ctx.warehouseCity() + ")", fontBody));
            }
            site.add(new Chunk(".", fontBody));
            document.add(site);
        }

        if (notBlank(ctx.payload().customNotes())) {
            Paragraph notes = new Paragraph();
            notes.setAlignment(Element.ALIGN_JUSTIFIED);
            notes.setLeading(16);
            notes.setFirstLineIndent(28);
            notes.setSpacingBefore(4);
            notes.setSpacingAfter(8);
            notes.add(new Chunk("Observations : ", fontBodyBold));
            notes.add(new Chunk(ctx.payload().customNotes().trim(), fontBody));
            document.add(notes);
        }

        Paragraph purpose = new Paragraph();
        purpose.setAlignment(Element.ALIGN_JUSTIFIED);
        purpose.setLeading(16);
        purpose.setFirstLineIndent(28);
        purpose.setSpacingBefore(8);
        String purposeText = firstNonBlank(ctx.payload().purpose(), defaultPurpose(ctx.type()));
        purpose.add(new Chunk(
                "La présente attestation est délivrée pour servir et valoir ce que de droit"
                        + (purposeText == null || purposeText.isBlank() ? "." : ", notamment afin de " + purposeText + "."),
                fontBody
        ));
        document.add(purpose);
    }

    private Phrase bodyForType(AttestationDocumentContext ctx) {
        return switch (ctx.type()) {
            case TRAVAIL -> bodyTravail(ctx);
            case SALAIRE -> bodySalaire(ctx);
            case REMUNERATION -> bodyRemuneration(ctx);
            case PRESENCE -> bodyPresence(ctx);
            case STAGE -> bodyStage(ctx);
            case FIN_TRAVAIL -> bodyFinTravail(ctx);
            case CESSATION_ACTIVITE -> bodyCessation(ctx);
            case FONCTION -> bodyFonction(ctx);
            case ANCIENNETE -> bodyAnciennete(ctx);
            case CONGE -> bodyConge(ctx);
            case REPRISE_TRAVAIL -> bodyReprise(ctx);
        };
    }

    private Phrase bodyTravail(AttestationDocumentContext ctx) {
        Phrase p = new Phrase();
        p.add(new Chunk(honorific(ctx.employee()), fontBody));
        p.add(new Chunk(ctx.employeeFullName(), fontBodyBold));
        appendIdentity(p, ctx);
        p.add(new Chunk(" est employé(e) au sein de notre entreprise en qualité de ", fontBody));
        p.add(new Chunk(firstNonBlank(ctx.positionName(), "collaborateur(trice)"), fontBodyBold));
        if (notBlank(ctx.departmentName())) {
            p.add(new Chunk(", rattaché(e) au département ", fontBody));
            p.add(new Chunk(ctx.departmentName(), fontBodyBold));
        }
        p.add(new Chunk(", sous contrat ", fontBody));
        p.add(new Chunk(ctx.contractLabel(), fontBodyBold));
        if (ctx.employee().getHireDate() != null) {
            p.add(new Chunk(", depuis le ", fontBody));
            p.add(new Chunk(formatDate(ctx.employee().getHireDate()), fontBodyBold));
        }
        p.add(new Chunk(
                ". À la date de la présente, l'intéressé(e) fait toujours partie de nos effectifs "
                        + "et exerce effectivement ses fonctions.",
                fontBody
        ));
        return p;
    }

    private Phrase bodySalaire(AttestationDocumentContext ctx) {
        Phrase p = bodyTravailBase(ctx);
        p.add(new Chunk(
                "\n\nNous confirmons que sa rémunération mensuelle brute s'élève à ",
                fontBody
        ));
        p.add(new Chunk(formatMoney(ctx.payload().salaryAmount(), currency(ctx)), fontBodyBold));
        if (notBlank(ctx.payload().salaryPeriod())) {
            p.add(new Chunk(" (" + ctx.payload().salaryPeriod().trim() + ")", fontBody));
        }
        p.add(new Chunk(
                ". Cette attestation de salaire peut être produite auprès d'un établissement bancaire "
                        + "ou de toute administration compétente.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyRemuneration(AttestationDocumentContext ctx) {
        Phrase p = bodyTravailBase(ctx);
        p.add(new Chunk(
                "\n\nLa rémunération globale de l'intéressé(e) comprend un salaire de base de ",
                fontBody
        ));
        p.add(new Chunk(formatMoney(ctx.payload().salaryAmount(), currency(ctx)), fontBodyBold));
        if (notBlank(ctx.payload().benefitsDescription())) {
            p.add(new Chunk(", ainsi que les éléments suivants : ", fontBody));
            p.add(new Chunk(ctx.payload().benefitsDescription().trim(), fontBodyBold));
        }
        p.add(new Chunk(
                ". La présente attestation de rémunération est établie conformément aux informations "
                        + "figurant dans nos registres de paie.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyPresence(AttestationDocumentContext ctx) {
        Phrase p = new Phrase();
        p.add(new Chunk(honorific(ctx.employee()), fontBody));
        p.add(new Chunk(ctx.employeeFullName(), fontBodyBold));
        appendIdentity(p, ctx);
        p.add(new Chunk(" a été présent(e) et a exercé ses fonctions au sein de ", fontBody));
        p.add(new Chunk(displayOrgName(ctx.organisation()), fontBodyBold));
        LocalDate from = ctx.payload().periodFrom();
        LocalDate to = ctx.payload().periodTo();
        if (from != null && to != null) {
            p.add(new Chunk(" durant la période allant du ", fontBody));
            p.add(new Chunk(formatDate(from), fontBodyBold));
            p.add(new Chunk(" au ", fontBody));
            p.add(new Chunk(formatDate(to), fontBodyBold));
        }
        p.add(new Chunk(
                ", sans interruption justifiant une absence injustifiée selon nos registres de présence.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyStage(AttestationDocumentContext ctx) {
        Phrase p = new Phrase();
        p.add(new Chunk(honorific(ctx.employee()), fontBody));
        p.add(new Chunk(ctx.employeeFullName(), fontBodyBold));
        appendIdentity(p, ctx);
        if (notBlank(ctx.payload().stageSchool())) {
            p.add(new Chunk(", étudiant(e) / stagiaire provenant de ", fontBody));
            p.add(new Chunk(ctx.payload().stageSchool().trim(), fontBodyBold));
        }
        p.add(new Chunk(", a effectué un stage au sein de notre entreprise", fontBody));
        if (notBlank(ctx.positionName())) {
            p.add(new Chunk(" en qualité de ", fontBody));
            p.add(new Chunk(ctx.positionName(), fontBodyBold));
        }
        LocalDate from = firstDate(ctx.payload().periodFrom(), ctx.employee().getHireDate());
        LocalDate to = firstDate(ctx.payload().periodTo(), ctx.employee().getTerminationDate());
        if (from != null) {
            p.add(new Chunk(", du ", fontBody));
            p.add(new Chunk(formatDate(from), fontBodyBold));
        }
        if (to != null) {
            p.add(new Chunk(" au ", fontBody));
            p.add(new Chunk(formatDate(to), fontBodyBold));
        }
        if (notBlank(ctx.payload().stageSupervisor())) {
            p.add(new Chunk(", sous la supervision de ", fontBody));
            p.add(new Chunk(ctx.payload().stageSupervisor().trim(), fontBodyBold));
        }
        p.add(new Chunk(
                ". Durant cette période, l'intéressé(e) a respecté les règles internes "
                        + "et a accompli les missions confiées.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyFinTravail(AttestationDocumentContext ctx) {
        Phrase p = bodyTravailBase(ctx);
        LocalDate end = firstDate(ctx.employee().getTerminationDate(), ctx.payload().periodTo());
        p.add(new Chunk("\n\nLe contrat de travail a pris fin le ", fontBody));
        p.add(new Chunk(end != null ? formatDate(end) : formatDate(ctx.issueDate()), fontBodyBold));
        if (notBlank(ctx.payload().endReason())) {
            p.add(new Chunk(", pour le motif suivant : ", fontBody));
            p.add(new Chunk(ctx.payload().endReason().trim(), fontBodyBold));
        }
        p.add(new Chunk(
                ". L'intéressé(e) a quitté nos effectifs à cette date. "
                        + "La présente attestation de fin de travail est délivrée pour formaliser "
                        + "la cessation de la relation de travail.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyCessation(AttestationDocumentContext ctx) {
        Phrase p = bodyTravailBase(ctx);
        LocalDate end = firstDate(ctx.employee().getTerminationDate(), ctx.payload().periodTo());
        p.add(new Chunk(
                "\n\nNous attestons la cessation d'activité professionnelle de l'intéressé(e) "
                        + "au sein de notre société à compter du ",
                fontBody
        ));
        p.add(new Chunk(end != null ? formatDate(end) : formatDate(ctx.issueDate()), fontBodyBold));
        if (notBlank(ctx.payload().endReason())) {
            p.add(new Chunk(". Motif : ", fontBody));
            p.add(new Chunk(ctx.payload().endReason().trim(), fontBodyBold));
        }
        p.add(new Chunk(
                ". Cette attestation de cessation d'activité peut être présentée aux organismes "
                        + "sociaux, fiscaux ou à toute autorité compétente.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyFonction(AttestationDocumentContext ctx) {
        String function = firstNonBlank(ctx.payload().functionTitle(), ctx.positionName(), "ses fonctions");
        Phrase p = new Phrase();
        p.add(new Chunk(honorific(ctx.employee()), fontBody));
        p.add(new Chunk(ctx.employeeFullName(), fontBodyBold));
        appendIdentity(p, ctx);
        p.add(new Chunk(" occupe au sein de notre entreprise la fonction de ", fontBody));
        p.add(new Chunk(function, fontBodyBold));
        if (notBlank(ctx.departmentName())) {
            p.add(new Chunk(" (département ", fontBody));
            p.add(new Chunk(ctx.departmentName(), fontBodyBold));
            p.add(new Chunk(")", fontBody));
        }
        if (notBlank(ctx.payload().functionDescription())) {
            p.add(new Chunk(". Ses principales missions consistent notamment à : ", fontBody));
            p.add(new Chunk(ctx.payload().functionDescription().trim(), fontBodyBold));
        }
        p.add(new Chunk(
                ". La présente attestation de fonction confirme l'affectation et les responsabilités "
                        + "exercées à la date d'émission.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyAnciennete(AttestationDocumentContext ctx) {
        Phrase p = bodyTravailBase(ctx);
        int years = ctx.payload().seniorityYears() != null
                ? ctx.payload().seniorityYears()
                : computeYears(ctx.employee().getHireDate(), ctx.issueDate());
        int months = ctx.payload().seniorityMonths() != null
                ? ctx.payload().seniorityMonths()
                : computeMonthsRemainder(ctx.employee().getHireDate(), ctx.issueDate());
        p.add(new Chunk(
                "\n\nÀ la date de la présente, l'ancienneté de l'intéressé(e) au sein de notre société "
                        + "est de ",
                fontBody
        ));
        p.add(new Chunk(years + " an(s)", fontBodyBold));
        if (months > 0) {
            p.add(new Chunk(" et ", fontBody));
            p.add(new Chunk(months + " mois", fontBodyBold));
        }
        if (ctx.employee().getHireDate() != null) {
            p.add(new Chunk(", calculée à compter du ", fontBody));
            p.add(new Chunk(formatDate(ctx.employee().getHireDate()), fontBodyBold));
        }
        p.add(new Chunk(
                ". Cette attestation d'ancienneté est établie sur la base de nos registres RH.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyConge(AttestationDocumentContext ctx) {
        Phrase p = new Phrase();
        p.add(new Chunk(honorific(ctx.employee()), fontBody));
        p.add(new Chunk(ctx.employeeFullName(), fontBodyBold));
        appendIdentity(p, ctx);
        p.add(new Chunk(" est / a été en situation de congé", fontBody));
        if (notBlank(ctx.payload().leaveTypeLabel())) {
            p.add(new Chunk(" de type ", fontBody));
            p.add(new Chunk(ctx.payload().leaveTypeLabel().trim(), fontBodyBold));
        }
        LocalDate from = ctx.payload().periodFrom();
        LocalDate to = ctx.payload().periodTo();
        if (from != null && to != null) {
            p.add(new Chunk(" pour la période du ", fontBody));
            p.add(new Chunk(formatDate(from), fontBodyBold));
            p.add(new Chunk(" au ", fontBody));
            p.add(new Chunk(formatDate(to), fontBodyBold));
        }
        p.add(new Chunk(
                ". Ce congé a été dûment autorisé conformément aux procédures internes "
                        + "et à la réglementation applicable. La présente attestation de congé "
                        + "peut être produite auprès de toute autorité ou organisme concerné.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyReprise(AttestationDocumentContext ctx) {
        Phrase p = new Phrase();
        p.add(new Chunk(honorific(ctx.employee()), fontBody));
        p.add(new Chunk(ctx.employeeFullName(), fontBodyBold));
        appendIdentity(p, ctx);
        LocalDate returnDate = firstDate(ctx.payload().returnDate(), ctx.payload().periodFrom(), ctx.issueDate());
        p.add(new Chunk(" a repris effectivement le travail au sein de notre entreprise à compter du ", fontBody));
        p.add(new Chunk(formatDate(returnDate), fontBodyBold));
        if (notBlank(ctx.positionName())) {
            p.add(new Chunk(", en qualité de ", fontBody));
            p.add(new Chunk(ctx.positionName(), fontBodyBold));
        }
        p.add(new Chunk(
                ". L'intéressé(e) a réintégré son poste et exerce à nouveau ses fonctions "
                        + "dans les conditions habituelles. La présente attestation de reprise du travail "
                        + "est délivrée pour formaliser cette réintégration.",
                fontBody
        ));
        return p;
    }

    private Phrase bodyTravailBase(AttestationDocumentContext ctx) {
        Phrase p = new Phrase();
        p.add(new Chunk(honorific(ctx.employee()), fontBody));
        p.add(new Chunk(ctx.employeeFullName(), fontBodyBold));
        appendIdentity(p, ctx);
        p.add(new Chunk(" a été / est employé(e) au sein de ", fontBody));
        p.add(new Chunk(displayOrgName(ctx.organisation()), fontBodyBold));
        p.add(new Chunk(" en qualité de ", fontBody));
        p.add(new Chunk(firstNonBlank(ctx.positionName(), "collaborateur(trice)"), fontBodyBold));
        p.add(new Chunk(", sous contrat ", fontBody));
        p.add(new Chunk(ctx.contractLabel(), fontBodyBold));
        if (ctx.employee().getHireDate() != null) {
            p.add(new Chunk(", depuis le ", fontBody));
            p.add(new Chunk(formatDate(ctx.employee().getHireDate()), fontBodyBold));
        }
        p.add(new Chunk(".", fontBody));
        return p;
    }

    private void appendIdentity(Phrase p, AttestationDocumentContext ctx) {
        if (notBlank(ctx.employee().getNationalId())) {
            p.add(new Chunk(", titulaire de la pièce d'identité n° ", fontBody));
            p.add(new Chunk(ctx.employee().getNationalId(), fontBodyBold));
        }
        if (notBlank(ctx.employee().getEmployeeNumber())) {
            p.add(new Chunk(" (matricule n° ", fontBody));
            p.add(new Chunk(ctx.employee().getEmployeeNumber(), fontBodyBold));
            p.add(new Chunk(")", fontBody));
        }
    }

    private void addClosing(Document document, AttestationDocumentContext ctx) throws Exception {
        document.add(Chunk.NEWLINE);
        String place = firstNonBlank(ctx.issuePlace(), ctx.warehouseCity(), ctx.organisation().getCity(), "……………………");
        Paragraph placeDate = new Paragraph(
                "Fait à " + place + ", le " + formatDate(ctx.issueDate()) + ".",
                fontBody
        );
        placeDate.setAlignment(Element.ALIGN_RIGHT);
        placeDate.setSpacingBefore(14);
        document.add(placeDate);
    }

    private void addSignatureBlock(Document document, AttestationDocumentContext ctx) throws Exception {
        document.add(Chunk.NEWLINE);
        document.add(Chunk.NEWLINE);
        PdfPTable table = new PdfPTable(1);
        table.setWidthPercentage(48);
        table.setHorizontalAlignment(Element.ALIGN_RIGHT);

        Paragraph label = new Paragraph("Signature et cachet de l'employeur", fontSmall);
        label.setAlignment(Element.ALIGN_CENTER);
        PdfPCell labelCell = new PdfPCell(label);
        labelCell.setBorder(Rectangle.NO_BORDER);
        labelCell.setHorizontalAlignment(Element.ALIGN_CENTER);
        table.addCell(labelCell);

        Paragraph signatory = new Paragraph(signatoryName(ctx), fontBodyBold);
        signatory.setAlignment(Element.ALIGN_CENTER);
        PdfPCell nameCell = new PdfPCell(signatory);
        nameCell.setBorder(Rectangle.NO_BORDER);
        nameCell.setHorizontalAlignment(Element.ALIGN_CENTER);
        nameCell.setPaddingTop(36);
        table.addCell(nameCell);

        if (notBlank(signatoryTitle(ctx))) {
            Paragraph title = new Paragraph(signatoryTitle(ctx), fontSmall);
            title.setAlignment(Element.ALIGN_CENTER);
            PdfPCell titleCell = new PdfPCell(title);
            titleCell.setBorder(Rectangle.NO_BORDER);
            titleCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            table.addCell(titleCell);
        }

        document.add(table);
    }

    private static String defaultPurpose(AttestationType type) {
        return switch (type) {
            case TRAVAIL -> "justifier de l'emploi auprès de toute administration ou organisme";
            case SALAIRE, REMUNERATION -> "justifier des revenus auprès d'un établissement bancaire ou organisme social";
            case PRESENCE -> "justifier de la présence effective sur la période indiquée";
            case STAGE -> "justifier de l'accomplissement du stage";
            case FIN_TRAVAIL, CESSATION_ACTIVITE -> "justifier de la fin de la relation de travail";
            case FONCTION -> "justifier des fonctions exercées";
            case ANCIENNETE -> "justifier de l'ancienneté dans l'entreprise";
            case CONGE -> "justifier de la situation de congé";
            case REPRISE_TRAVAIL -> "justifier de la reprise effective du travail";
        };
    }

    private static String honorific(Employee employee) {
        return switch (employee.getGender()) {
            case FEMALE -> "Madame ";
            case MALE -> "Monsieur ";
            default -> "Madame / Monsieur ";
        };
    }

    private static String signatoryName(AttestationDocumentContext ctx) {
        return firstNonBlank(ctx.payload().signatoryName(), "Le Responsable des Ressources Humaines");
    }

    private static String signatoryTitle(AttestationDocumentContext ctx) {
        return firstNonBlank(ctx.payload().signatoryTitle(), "Responsable RH");
    }

    private static String currency(AttestationDocumentContext ctx) {
        return firstNonBlank(
                ctx.payload().salaryCurrency(),
                ctx.organisation().getDefaultCurrency(),
                "MAD"
        );
    }

    private static String formatMoney(BigDecimal amount, String currency) {
        if (amount == null) {
            return "…………………… " + currency;
        }
        NumberFormat nf = NumberFormat.getNumberInstance(FR);
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        return nf.format(amount) + " " + currency;
    }

    private static String formatDate(LocalDate date) {
        if (date == null) {
            return "……………………";
        }
        return DATE_FR.format(date);
    }

    private static String displayOrgName(Organisation org) {
        if (notBlank(org.getLegalName())) {
            return org.getLegalName().trim();
        }
        if (notBlank(org.getTradeName())) {
            return org.getTradeName().trim();
        }
        return "l'entreprise";
    }

    private static String formatAddress(Organisation org) {
        StringBuilder sb = new StringBuilder();
        if (notBlank(org.getAddressLine1())) {
            sb.append(org.getAddressLine1().trim());
        }
        if (notBlank(org.getAddressLine2())) {
            if (!sb.isEmpty()) {
                sb.append(", ");
            }
            sb.append(org.getAddressLine2().trim());
        }
        String cityLine = joinNonBlank(" ", org.getPostalCode(), org.getCity());
        if (!cityLine.isBlank()) {
            if (!sb.isEmpty()) {
                sb.append(" — ");
            }
            sb.append(cityLine);
        }
        if (notBlank(org.getCountryCode())) {
            if (!sb.isEmpty()) {
                sb.append(" — ");
            }
            sb.append(org.getCountryCode().trim().toUpperCase(Locale.ROOT));
        }
        return sb.toString();
    }

    private static String formatOrgIds(Organisation org) {
        StringBuilder sb = new StringBuilder();
        if (notBlank(org.getRegistrationNumber())) {
            sb.append("RC / Immat. : ").append(org.getRegistrationNumber().trim());
        }
        if (notBlank(org.getTaxId())) {
            if (!sb.isEmpty()) {
                sb.append("  |  ");
            }
            sb.append("IF / ICE / Taxe : ").append(org.getTaxId().trim());
        }
        return sb.toString();
    }

    private static String formatContact(Organisation org) {
        return joinNonBlank("  |  ", org.getPhone(), org.getEmail(), org.getWebsite());
    }

    private static int computeYears(LocalDate hireDate, LocalDate issueDate) {
        if (hireDate == null || issueDate == null || issueDate.isBefore(hireDate)) {
            return 0;
        }
        return (int) ChronoUnit.YEARS.between(hireDate, issueDate);
    }

    private static int computeMonthsRemainder(LocalDate hireDate, LocalDate issueDate) {
        if (hireDate == null || issueDate == null || issueDate.isBefore(hireDate)) {
            return 0;
        }
        long totalMonths = ChronoUnit.MONTHS.between(hireDate, issueDate);
        return (int) (totalMonths % 12);
    }

    private static LocalDate firstDate(LocalDate... dates) {
        if (dates == null) {
            return null;
        }
        for (LocalDate d : dates) {
            if (d != null) {
                return d;
            }
        }
        return null;
    }

    private static String firstNonBlank(String... values) {
        if (values == null) {
            return null;
        }
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return null;
    }

    private static String joinNonBlank(String sep, String... values) {
        StringBuilder sb = new StringBuilder();
        if (values == null) {
            return "";
        }
        for (String v : values) {
            if (v == null || v.isBlank()) {
                continue;
            }
            if (!sb.isEmpty()) {
                sb.append(sep);
            }
            sb.append(v.trim());
        }
        return sb.toString();
    }

    private static boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }
}
