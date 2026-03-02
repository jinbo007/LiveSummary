import FormatUtil from './utils/format.js';

const ExportService = {
  async export(meeting, format) {
    const exporters = {
      pdf: () => this.exportToPDF(meeting),
      md: () => this.exportToMarkdown(meeting),
      docx: () => this.exportToWord(meeting),
      txt: () => this.exportToText(meeting)
    };

    const exporter = exporters[format];
    if (!exporter) {
      throw new Error('不支持的导出格式');
    }

    return exporter();
  },

  async exportToPDF(meeting) {
    const { jsPDF } = await import('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.es.min.js');
    
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - 2 * margin;
    let y = margin;

    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    const title = meeting.title || '会议记录';
    doc.text(title, pageWidth / 2, y, { align: 'center' });
    y += 15;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text(`日期: ${FormatUtil.formatDateTime(meeting.startTime)}`, margin, y);
    doc.text(`时长: ${FormatUtil.formatDuration(meeting.duration || 0)}`, margin + 60, y);
    y += 10;

    if (meeting.url) {
      doc.setTextColor(59, 130, 246);
      doc.text(`来源: ${FormatUtil.truncateText(meeting.url, 60)}`, margin, y);
      doc.setTextColor(0);
      y += 10;
    }

    doc.setDrawColor(200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 10;

    if (meeting.summary?.summary) {
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('会议摘要', margin, y);
      y += 8;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      const summaryLines = doc.splitTextToSize(meeting.summary.summary, contentWidth);
      doc.text(summaryLines, margin, y);
      y += summaryLines.length * 5 + 10;
    }

    if (meeting.summary?.keyPoints?.length > 0) {
      if (y > 250) {
        doc.addPage();
        y = margin;
      }

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('关键要点', margin, y);
      y += 8;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      meeting.summary.keyPoints.forEach(point => {
        const lines = doc.splitTextToSize(`• ${point}`, contentWidth - 5);
        if (y + lines.length * 5 > 280) {
          doc.addPage();
          y = margin;
        }
        doc.text(lines, margin + 5, y);
        y += lines.length * 5 + 3;
      });
      y += 5;
    }

    if (meeting.summary?.keywords?.length > 0) {
      if (y > 260) {
        doc.addPage();
        y = margin;
      }

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('关键词', margin, y);
      y += 8;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(meeting.summary.keywords.join(', '), margin, y);
      y += 10;
    }

    if (meeting.transcript?.length > 0) {
      doc.addPage();
      y = margin;

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('完整转写', margin, y);
      y += 10;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');

      meeting.transcript.forEach(segment => {
        if (!segment.text.trim()) return;
        
        const timestamp = FormatUtil.formatTimestamp(segment.timestamp, meeting.startTime);
        const text = `[${timestamp}] ${segment.text}`;
        const lines = doc.splitTextToSize(text, contentWidth);
        
        if (y + lines.length * 4 > 280) {
          doc.addPage();
          y = margin;
        }
        
        doc.text(lines, margin, y);
        y += lines.length * 4 + 2;
      });
    }

    const filename = FormatUtil.generateFilename(title, 'pdf');
    doc.save(filename);
  },

  async exportToMarkdown(meeting) {
    let md = `# ${meeting.title || '会议记录'}\n\n`;
    md += `**日期:** ${FormatUtil.formatDateTime(meeting.startTime)}\n`;
    md += `**时长:** ${FormatUtil.formatDuration(meeting.duration || 0)}\n`;
    
    if (meeting.url) {
      md += `**来源:** [${meeting.url}](${meeting.url})\n`;
    }
    
    md += '\n---\n\n';

    if (meeting.summary?.summary) {
      md += `## 摘要\n\n${meeting.summary.summary}\n\n`;
    }

    if (meeting.summary?.keyPoints?.length > 0) {
      md += `## 关键要点\n\n`;
      meeting.summary.keyPoints.forEach(point => {
        md += `- ${point}\n`;
      });
      md += '\n';
    }

    if (meeting.summary?.keywords?.length > 0) {
      md += `## 关键词\n\n`;
      md += meeting.summary.keywords.map(k => `\`${k}\``).join(' ') + '\n\n';
    }

    if (meeting.transcript?.length > 0) {
      md += `## 完整转写\n\n`;
      meeting.transcript.forEach(segment => {
        if (segment.text.trim()) {
          const timestamp = FormatUtil.formatTimestamp(segment.timestamp, meeting.startTime);
          md += `**[${timestamp}]** ${segment.text}\n\n`;
        }
      });
    }

    const filename = FormatUtil.generateFilename(meeting.title || '会议记录', 'md');
    this.downloadText(md, filename, 'text/markdown');
  },

  async exportToWord(meeting) {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = 
      await import('https://cdn.jsdelivr.net/npm/docx@8.2.0/build/index.mjs');

    const children = [];

    children.push(new Paragraph({
      text: meeting.title || '会议记录',
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER
    }));

    children.push(new Paragraph({
      children: [
        new TextRun({ text: `日期: ${FormatUtil.formatDateTime(meeting.startTime)}`, size: 22 }),
        new TextRun({ text: '    ' }),
        new TextRun({ text: `时长: ${FormatUtil.formatDuration(meeting.duration || 0)}`, size: 22 })
      ]
    }));

    if (meeting.url) {
      children.push(new Paragraph({
        children: [new TextRun({ text: `来源: ${meeting.url}`, size: 20, color: '3B82F6' })]
      }));
    }

    children.push(new Paragraph({ text: '' }));

    if (meeting.summary?.summary) {
      children.push(new Paragraph({
        text: '会议摘要',
        heading: HeadingLevel.HEADING_1
      }));
      children.push(new Paragraph({
        text: meeting.summary.summary
      }));
    }

    if (meeting.summary?.keyPoints?.length > 0) {
      children.push(new Paragraph({
        text: '关键要点',
        heading: HeadingLevel.HEADING_1
      }));
      meeting.summary.keyPoints.forEach(point => {
        children.push(new Paragraph({
          text: `• ${point}`
        }));
      });
    }

    if (meeting.summary?.keywords?.length > 0) {
      children.push(new Paragraph({
        text: '关键词',
        heading: HeadingLevel.HEADING_1
      }));
      children.push(new Paragraph({
        text: meeting.summary.keywords.join(', ')
      }));
    }

    if (meeting.transcript?.length > 0) {
      children.push(new Paragraph({
        text: '完整转写',
        heading: HeadingLevel.HEADING_1
      }));
      meeting.transcript.forEach(segment => {
        if (segment.text.trim()) {
          const timestamp = FormatUtil.formatTimestamp(segment.timestamp, meeting.startTime);
          children.push(new Paragraph({
            children: [
              new TextRun({ text: `[${timestamp}] `, bold: true, size: 20 }),
              new TextRun({ text: segment.text, size: 20 })
            ]
          }));
        }
      });
    }

    const doc = new Document({
      sections: [{ children }]
    });

    const blob = await Packer.toBlob(doc);
    const filename = FormatUtil.generateFilename(meeting.title || '会议记录', 'docx');
    this.downloadBlob(blob, filename);
  },

  exportToText(meeting) {
    let txt = `${meeting.title || '会议记录'}\n`;
    txt += `${'='.repeat(50)}\n\n`;
    txt += `日期: ${FormatUtil.formatDateTime(meeting.startTime)}\n`;
    txt += `时长: ${FormatUtil.formatDuration(meeting.duration || 0)}\n`;
    
    if (meeting.url) {
      txt += `来源: ${meeting.url}\n`;
    }
    
    txt += '\n';

    if (meeting.summary?.summary) {
      txt += `摘要\n${'-'.repeat(20)}\n${meeting.summary.summary}\n\n`;
    }

    if (meeting.summary?.keyPoints?.length > 0) {
      txt += `关键要点\n${'-'.repeat(20)}\n`;
      meeting.summary.keyPoints.forEach(point => {
        txt += `• ${point}\n`;
      });
      txt += '\n';
    }

    if (meeting.summary?.keywords?.length > 0) {
      txt += `关键词: ${meeting.summary.keywords.join(', ')}\n\n`;
    }

    if (meeting.transcript?.length > 0) {
      txt += `完整转写\n${'-'.repeat(20)}\n`;
      meeting.transcript.forEach(segment => {
        if (segment.text.trim()) {
          const timestamp = FormatUtil.formatTimestamp(segment.timestamp, meeting.startTime);
          txt += `[${timestamp}] ${segment.text}\n`;
        }
      });
    }

    const filename = FormatUtil.generateFilename(meeting.title || '会议记录', 'txt');
    this.downloadText(txt, filename, 'text/plain');
  },

  downloadText(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType + ';charset=utf-8' });
    this.downloadBlob(blob, filename);
  },

  downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
};

export default ExportService;
