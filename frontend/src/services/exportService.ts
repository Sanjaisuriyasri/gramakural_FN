import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AnalyticsOverview, ComplaintSummaryItem, Language } from '../types/index.ts';
import { localizedName, translations } from '../i18n/translations.ts';

export function exportComplaintsToExcel(
  complaints: ComplaintSummaryItem[],
  filename = 'GramaKural_Complaints_Report.xlsx',
  language: Language = 'en'
): void {
  const t = translations[language];
  const rows = complaints.map((c) => ({
    [t.exports.colComplaintId]: c.complaintNumber,
    [t.exports.colTitle]: c.title,
    [t.exports.colCategory]: localizedName(c.category, language),
    [t.exports.colSubcategory]: localizedName(c.subcategory, language),
    [t.exports.colDepartment]: localizedName(c.department, language),
    [t.exports.colPanchayat]: localizedName(c.panchayat, language),
    [t.exports.colVillage]: localizedName(c.village, language),
    [t.exports.colWard]: localizedName(c.ward, language),
    [t.exports.colPriority]: (t.priorities as Record<string, string>)[c.priority] ?? c.priority,
    [t.exports.colStatus]: (t.statuses as Record<string, string>)[c.status] ?? c.status,
    [t.exports.colOverdue]: c.isOverdue ? t.common.yes : t.common.no,
    [t.exports.colEscalationLevel]: c.escalationLevel,
    [t.exports.colWorker]: c.worker?.fullName ?? t.common.unassigned,
    [t.exports.colRegisteredDate]: new Date(c.createdAt).toLocaleString(language === 'ta' ? 'ta-IN' : 'en-IN'),
    [t.exports.colSlaDeadline]: new Date(c.originalSlaDeadline).toLocaleString(language === 'ta' ? 'ta-IN' : 'en-IN'),
    [t.exports.colSampleData]: c.isDemo ? t.common.demoData : t.common.liveData,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, t.exports.sheetName);
  XLSX.writeFile(workbook, filename);
}

export function exportComplaintsToPdf(
  complaints: ComplaintSummaryItem[],
  overview?: AnalyticsOverview | null,
  title = 'GramaKural Civic Complaint Report'
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(16);
  doc.setTextColor(20, 90, 62);
  doc.text(title, 40, 42);

  doc.setFontSize(9);
  doc.setTextColor(74, 96, 88);
  const generatedAt = new Date().toLocaleString();
  const demoNote = overview?.hasDemoData ? '  |  Includes marked demonstration records' : '';
  doc.text(`Generated: ${generatedAt}${demoNote}`, 40, 58);

  if (overview) {
    doc.setFontSize(10);
    doc.setTextColor(18, 35, 30);
    const s = overview.summary;
    doc.text(
      `Total: ${s.total}   |   Closed: ${s.closed}   |   In Progress: ${s.inProgress}   |   Overdue: ${s.overdue} (${s.overduePct}%)   |   Escalated: ${s.escalated}   |   Avg Resolution: ${s.avgResolutionHours}h`,
      40,
      78
    );
  }

  autoTable(doc, {
    startY: overview ? 92 : 72,
    head: [['ID', 'Category', 'Panchayat / Ward', 'Priority', 'Status', 'Worker', 'Overdue', 'Filed']],
    body: complaints.map((c) => [
      c.complaintNumber,
      c.category?.nameEn ?? '-',
      `${c.panchayat?.nameEn ?? '-'} / W${c.ward?.wardNumber ?? '-'}`,
      c.priority,
      c.status.replace(/_/g, ' '),
      c.worker?.fullName ?? 'Unassigned',
      c.isOverdue ? 'Yes' : 'No',
      new Date(c.createdAt).toLocaleDateString(),
    ]),
    headStyles: { fillColor: [20, 90, 62], fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [18, 35, 30] },
    alternateRowStyles: { fillColor: [244, 247, 245] },
    margin: { left: 40, right: 40 },
  });

  doc.save('GramaKural_Complaints_Report.pdf');
}
