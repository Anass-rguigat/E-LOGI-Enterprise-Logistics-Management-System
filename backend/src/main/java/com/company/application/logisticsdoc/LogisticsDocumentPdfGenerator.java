package com.company.application.logisticsdoc;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;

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
import com.lowagie.text.pdf.PdfPageEventHelper;
import com.lowagie.text.pdf.PdfWriter;
import com.lowagie.text.pdf.draw.LineSeparator;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.warehouse.Organisation;

@Component
public class LogisticsDocumentPdfGenerator {

    private static final Locale FR = Locale.FRANCE;
    private static final DateTimeFormatter DATE_TIME_FR =
            DateTimeFormatter.ofPattern("d MMMM yyyy HH:mm", FR).withZone(ZoneId.systemDefault());

    private static final Color ACCENT = new Color(15, 75, 90);
    private static final Color LABEL_BG = new Color(241, 245, 247);
    private static final Color ZEBRA_ROW = new Color(248, 250, 252);
    private static final Color BORDER_LIGHT = new Color(210, 215, 220);
    private static final Color WHITE = Color.WHITE;

    private final Font fontOrgName;
    private final Font fontOrgMeta;
    private final Font fontTitle;
    private final Font fontSubtitle;
    private final Font fontBody;
    private final Font fontBodyBold;
    private final Font fontSmall;
    private final Font fontLabel;
    private final Font fontSection;
    private final Font fontWhiteBold;
    private final Font fontItalicSmall;

    public LogisticsDocumentPdfGenerator() {
        FontFactory.registerDirectories();
        fontOrgName = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13);
        fontOrgMeta = FontFactory.getFont(FontFactory.HELVETICA, 9);
        fontTitle = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16);
        fontSubtitle = FontFactory.getFont(FontFactory.HELVETICA, 10);
        fontBody = FontFactory.getFont(FontFactory.HELVETICA, 10);
        fontBodyBold = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10);
        fontSmall = FontFactory.getFont(FontFactory.HELVETICA, 8);
        fontLabel = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9);
        fontSection = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, ACCENT);
        fontWhiteBold = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, WHITE);
        fontItalicSmall = FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 9);
    }

    public byte[] generate(
            Organisation organisation,
            byte[] organisationLogo,
            LogisticsDocumentKind kind,
            String documentNumber,
            Instant issuedAt,
            LogisticsDocumentResolvedSource source,
            String signedByName,
            String signatureNote
    ) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4, 52, 52, 48, 54);
            PdfWriter writer = PdfWriter.getInstance(document, out);
            writer.setPageEvent(new DocumentFooterEvent(documentNumber, fontSmall));
            document.open();

            addLetterhead(document, organisation, organisationLogo);
            addDocumentBanner(document, kind, source.title());
            addInfoStrip(document, documentNumber, source.sourceNumber(), issuedAt, kind);
            addSectionTitle(document, "Informations");
            addHeaderTable(document, source.headerFields());
            addLinesSection(document, source.lineHeaders(), source.lines());

            if (source.includeSignatureBlock()) {
                addSignatureBlock(document, signedByName, signatureNote);
            }

            document.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new ApplicationException(
                    ErrorCode.INTERNAL_ERROR,
                    "Failed to generate logistics document PDF",
                    org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                    ex
            );
        }
    }

    private void addLetterhead(Document document, Organisation org, byte[] logo) throws Exception {
        PdfPTable table = new PdfPTable(2);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{22f, 78f});

        PdfPCell logoCell = new PdfPCell();
        logoCell.setBorder(Rectangle.NO_BORDER);
        logoCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
        logoCell.setPaddingRight(8);
        if (logo != null && logo.length > 0) {
            try {
                Image image = Image.getInstance(logo);
                image.scaleToFit(72, 72);
                logoCell.addElement(image);
            } catch (Exception ignored) {
                logoCell.addElement(new Paragraph(" ", fontOrgMeta));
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
        PdfPCell textCell = new PdfPCell(orgBlock);
        textCell.setBorder(Rectangle.NO_BORDER);
        textCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
        table.addCell(textCell);
        document.add(table);

        LineSeparator mainRule = new LineSeparator();
        mainRule.setLineWidth(1.2f);
        mainRule.setLineColor(ACCENT);
        document.add(mainRule);
        LineSeparator thinRule = new LineSeparator();
        thinRule.setLineWidth(0.4f);
        thinRule.setOffset(-2);
        thinRule.setLineColor(BORDER_LIGHT);
        document.add(thinRule);
        document.add(Chunk.NEWLINE);
    }

    private void addDocumentBanner(Document document, LogisticsDocumentKind kind, String subtitle) throws Exception {
        Paragraph title = new Paragraph(kind.pdfTitle(), fontTitle);
        title.setAlignment(Element.ALIGN_CENTER);
        title.setSpacingBefore(4);
        title.setSpacingAfter(2);
        document.add(title);

        if (subtitle != null && !subtitle.isBlank()) {
            Paragraph sub = new Paragraph(subtitle.trim(), fontSubtitle);
            sub.setAlignment(Element.ALIGN_CENTER);
            sub.setSpacingAfter(4);
            document.add(sub);
        }

        LineSeparator underline = new LineSeparator();
        underline.setPercentage(55f);
        underline.setAlignment(Element.ALIGN_CENTER);
        underline.setLineWidth(0.6f);
        underline.setLineColor(ACCENT);
        document.add(underline);
        document.add(Chunk.NEWLINE);
    }

    private void addInfoStrip(
            Document document,
            String documentNumber,
            String sourceNumber,
            Instant issuedAt,
            LogisticsDocumentKind kind
    ) throws Exception {
        PdfPTable strip = new PdfPTable(4);
        strip.setWidthPercentage(100);
        strip.setWidths(new float[]{25f, 25f, 25f, 25f});
        strip.setSpacingAfter(10f);

        strip.addCell(infoStripCell("Document N°", blank(documentNumber)));
        strip.addCell(infoStripCell("Source N°", blank(sourceNumber)));
        strip.addCell(infoStripCell(
                "Émis le",
                issuedAt != null ? DATE_TIME_FR.format(issuedAt) : "—"
        ));
        strip.addCell(infoStripCell("Type", kind.getTitleFr()));

        document.add(strip);
    }

    private static PdfPCell infoStripCell(String label, String value) {
        Paragraph p = new Paragraph();
        p.setLeading(12);
        p.add(new Chunk(label + "\n", FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, new Color(90, 100, 110))));
        p.add(new Chunk(value, FontFactory.getFont(FontFactory.HELVETICA, 9)));
        PdfPCell cell = new PdfPCell(p);
        cell.setBorderColor(BORDER_LIGHT);
        cell.setBorderWidth(0.6f);
        cell.setPadding(7);
        cell.setBackgroundColor(WHITE);
        return cell;
    }

    private void addSectionTitle(Document document, String title) throws Exception {
        Paragraph p = new Paragraph(title, fontSection);
        p.setSpacingBefore(6);
        p.setSpacingAfter(6);
        document.add(p);
    }

    private void addHeaderTable(Document document, Map<String, String> fields) throws Exception {
        if (fields == null || fields.isEmpty()) {
            Paragraph empty = new Paragraph("Aucune information complémentaire.", fontItalicSmall);
            empty.setSpacingAfter(8);
            document.add(empty);
            return;
        }
        PdfPTable table = new PdfPTable(2);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{32f, 68f});
        table.setSpacingAfter(10f);
        for (Map.Entry<String, String> entry : fields.entrySet()) {
            table.addCell(fieldLabelCell(entry.getKey()));
            table.addCell(fieldValueCell(blank(entry.getValue())));
        }
        document.add(table);
    }

    private void addLinesSection(Document document, List<String> headers, List<List<String>> rows) throws Exception {
        addSectionTitle(document, headers.isEmpty() && (rows == null || rows.isEmpty()) ? "Détail" : "Lignes");
        if (headers == null || headers.isEmpty()) {
            Paragraph note = new Paragraph("Aucune ligne détaillée pour ce document.", fontItalicSmall);
            note.setSpacingAfter(8);
            document.add(note);
            return;
        }
        if (rows == null || rows.isEmpty()) {
            Paragraph note = new Paragraph("Aucune ligne à afficher.", fontItalicSmall);
            note.setSpacingAfter(8);
            document.add(note);
            return;
        }

        PdfPTable table = new PdfPTable(headers.size());
        table.setWidthPercentage(100);
        table.setSpacingAfter(10f);
        table.setHeaderRows(1);

        for (String h : headers) {
            PdfPCell head = new PdfPCell(new Phrase(h, fontWhiteBold));
            head.setBackgroundColor(ACCENT);
            head.setPadding(8);
            head.setBorderColor(ACCENT);
            head.setHorizontalAlignment(Element.ALIGN_LEFT);
            table.addCell(head);
        }

        int rowIndex = 0;
        for (List<String> row : rows) {
            Color rowBg = rowIndex % 2 == 0 ? WHITE : ZEBRA_ROW;
            for (int i = 0; i < headers.size(); i++) {
                String value = i < row.size() ? blank(row.get(i)) : "—";
                PdfPCell cell = new PdfPCell(new Phrase(value, fontBody));
                cell.setPadding(7);
                cell.setBackgroundColor(rowBg);
                cell.setBorderColor(BORDER_LIGHT);
                cell.setBorderWidth(0.4f);
                table.addCell(cell);
            }
            rowIndex++;
        }
        document.add(table);
    }

    private void addSignatureBlock(Document document, String signedByName, String signatureNote) throws Exception {
        document.add(Chunk.NEWLINE);
        addSectionTitle(document, "Signatures");

        PdfPTable table = new PdfPTable(2);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{50f, 50f});
        table.setSpacingBefore(4);

        table.addCell(signatureBox(
                "Émetteur / Entrepôt",
                signedByName,
                signatureNote,
                true
        ));
        table.addCell(signatureBox(
                "Réception / Client",
                null,
                null,
                false
        ));
        document.add(table);
    }

    private PdfPCell signatureBox(String heading, String prefilledName, String note, boolean showNote) {
        Paragraph block = new Paragraph();
        block.setLeading(14);
        block.add(new Chunk(heading + "\n\n", fontBodyBold));
        block.add(new Chunk("Nom : ", fontLabel));
        block.add(new Chunk(
                notBlank(prefilledName) ? prefilledName.trim() : "........................................",
                fontBody
        ));
        block.add(new Chunk("\n", fontBody));
        block.add(new Chunk("Date : ", fontLabel));
        block.add(new Chunk("........................................\n\n", fontBody));
        block.add(new Chunk("Signature :\n\n\n", fontLabel));
        if (showNote && notBlank(note)) {
            block.add(new Chunk(note.trim() + "\n", fontSmall));
        }

        PdfPCell cell = new PdfPCell(block);
        cell.setBorderColor(BORDER_LIGHT);
        cell.setBorderWidth(0.8f);
        cell.setPadding(10);
        cell.setMinimumHeight(120);
        return cell;
    }

    private static PdfPCell fieldLabelCell(String label) {
        PdfPCell cell = new PdfPCell(new Phrase(label, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9)));
        cell.setPadding(8);
        cell.setBackgroundColor(LABEL_BG);
        cell.setBorderColor(BORDER_LIGHT);
        cell.setBorderWidth(0.4f);
        return cell;
    }

    private static PdfPCell fieldValueCell(String value) {
        PdfPCell cell = new PdfPCell(new Phrase(value, FontFactory.getFont(FontFactory.HELVETICA, 10)));
        cell.setPadding(8);
        cell.setBackgroundColor(WHITE);
        cell.setBorderColor(BORDER_LIGHT);
        cell.setBorderWidth(0.4f);
        return cell;
    }

    private static String displayOrgName(Organisation org) {
        if (org.getLegalName() != null && !org.getLegalName().isBlank()) {
            return org.getLegalName().trim();
        }
        return org.getTradeName() != null ? org.getTradeName().trim() : "Organisation";
    }

    private static String formatAddress(Organisation org) {
        StringBuilder sb = new StringBuilder();
        if (notBlank(org.getAddressLine1())) {
            sb.append(org.getAddressLine1().trim());
        }
        if (notBlank(org.getPostalCode()) || notBlank(org.getCity())) {
            if (!sb.isEmpty()) {
                sb.append(", ");
            }
            if (notBlank(org.getPostalCode())) {
                sb.append(org.getPostalCode().trim()).append(' ');
            }
            if (notBlank(org.getCity())) {
                sb.append(org.getCity().trim());
            }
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
            sb.append("IF / ICE : ").append(org.getTaxId().trim());
        }
        return sb.toString();
    }

    private static String formatContact(Organisation org) {
        return joinNonBlank("  |  ", org.getPhone(), org.getEmail(), org.getWebsite());
    }

    private static String joinNonBlank(String sep, String... parts) {
        StringBuilder sb = new StringBuilder();
        for (String part : parts) {
            if (!notBlank(part)) {
                continue;
            }
            if (!sb.isEmpty()) {
                sb.append(sep);
            }
            sb.append(part.trim());
        }
        return sb.toString();
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private static String blank(String value) {
        if (value == null || value.isBlank()) {
            return "—";
        }
        return value.trim();
    }

    private static final class DocumentFooterEvent extends PdfPageEventHelper {
        private final String documentNumber;
        private final Font font;

        DocumentFooterEvent(String documentNumber, Font font) {
            this.documentNumber = blank(documentNumber);
            this.font = font;
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            PdfPTable footer = new PdfPTable(1);
            footer.setTotalWidth(document.right() - document.left());
            footer.setLockedWidth(true);

            PdfPCell lineCell = new PdfPCell();
            lineCell.setBorder(Rectangle.TOP);
            lineCell.setBorderColor(BORDER_LIGHT);
            lineCell.setBorderWidthTop(0.5f);
            lineCell.setPaddingTop(6);
            lineCell.setPaddingBottom(2);

            int page = writer.getPageNumber();
            String text = "E-logi · document officiel · " + documentNumber + " · page " + page;
            Paragraph p = new Paragraph(text, font);
            p.setAlignment(Element.ALIGN_CENTER);
            lineCell.addElement(p);
            lineCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            footer.addCell(lineCell);

            footer.writeSelectedRows(0, -1, document.left(), document.bottom() - 8, writer.getDirectContent());
        }
    }
}