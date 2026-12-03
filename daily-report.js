
document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    // ==========================================
    // CONFIGURATION
    // ==========================================

    const AREAS = [
        "PAK HYBRYDA",
        "FA - HYBRUDA",
        "RCTO PAK",
        "RCTO FA",
        "BODING LINE",
        "POLY ROOM",
        "POLY LINEA",
        "DOCKING A",
        "DOCKING B",
        "FA-A",
        "FA-B",
        "PAK-A",
        "PAK-B",
        "REPAIR",
        "SHIPPING",
        "FRU"
        "OLAS"
        "OLCS"
    
    ];

    const TECHNICIANS = {
        "First Shift": [
            "Daniela Huizar",
            "Oscar Martinez",
            "Samuel Bentancurt"
        ],
        "Second Shift": [
            "Daniel Castro",
            "Gamaliel Hernandez"
        ],
        "Third Shift": [
            "Antonio Barrios"
        ]
    };

    const ROUND_SCHEDULES = {
        "First Shift": [
            "06:00 AM",
            "07:30 AM",
            "09:00 AM",
            "11:00 AM",
            "01:00 PM",
            "03:30 PM"
        ],
        "Second Shift": [
            "03:30 PM",
            "05:00 PM",
            "07:00 PM",
            "09:00 PM",
            "11:00 PM",
            "11:55 PM"
        ],
        "Third Shift": [
            "12:00 AM",
            "01:00 AM",
            "02:00 AM",
            "03:30 AM",
            "04:30 AM",
            "06:00 AM"
        ]
    };

    const STATUS_OPTIONS = ["G", "W", "C", "N", "N/A"];

    let findings = [];

    // ==========================================
    // ELEMENTS
    // ==========================================

    const reportDate = document.getElementById("reportDate");
    const shift = document.getElementById("shift");
    const clockNumber = document.getElementById("clockNumber");
    const technician = document.getElementById("technician");

    const inspectionTableHead = document.getElementById("inspectionTableHead");
    const inspectionTableBody = document.getElementById("inspectionTableBody");

    const findingSource = document.getElementById("findingSource");
    const findingArea = document.getElementById("findingArea");
    const findingRound = document.getElementById("findingRound");
    const findingTime = document.getElementById("findingTime");
    const findingSeverity = document.getElementById("findingSeverity");
    const findingDescription = document.getElementById("findingDescription");
    const findingAction = document.getElementById("findingAction");

    const saveFindingButton = document.getElementById("saveFinding");
    const cancelFindingButton = document.getElementById("cancelFinding");
    const findingsList = document.getElementById("findingsList");

    // ==========================================
    // DATE AND TIME HELPERS
    // ==========================================

    function getLocalDate() {
        const now = new Date();

        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function getLocalTime() {
        const now = new Date();

        const hours = String(now.getHours()).padStart(2, "0");
        const minutes = String(now.getMinutes()).padStart(2, "0");

        return `${hours}:${minutes}`;
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return entities[character];
        });
    }

    function formatDate(value) {
        if (!value) return "Not specified";

        const parts = value.split("-");

        if (parts.length !== 3) return value;

        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    function formatTime(value) {
        if (!value) return "Not specified";

        const [hours, minutes] = value.split(":");
        const hourNumber = Number(hours);
        const suffix = hourNumber >= 12 ? "PM" : "AM";
        const formattedHour = hourNumber % 12 || 12;

        return `${String(formattedHour).padStart(2, "0")}:${minutes} ${suffix}`;
    }

    // ==========================================
    // INITIALIZE DATE
    // ==========================================

    reportDate.value = getLocalDate();

    // ==========================================
    // ROUND HEADERS - FIXED
    // ==========================================

    function updateRoundHeaders() {
        const selectedShift = shift.value;
        const schedule = ROUND_SCHEDULES[selectedShift] || [];

        const headers = inspectionTableHead.querySelectorAll("th");

        // First column is Operational Area.
        // Columns 2 to 7 are the six inspection rounds.

        for (let i = 1; i <= 6; i++) {
            const header = headers[i];

            if (!header) continue;

            const time = schedule[i - 1] || "Select shift";

            header.innerHTML = `
                <span>Round ${i}</span>
                <small class="round-time">${time}</small>
            `;
        }
    }

    // ==========================================
    // TECHNICIAN SELECTION
    // ==========================================

    function updateTechnicians() {
        const selectedShift = shift.value;
        const previousTechnician = technician.value;

        technician.innerHTML = "";

        if (!selectedShift || !TECHNICIANS[selectedShift]) {
            technician.disabled = true;
            technician.innerHTML = '<option value="">Select shift first</option>';

            updateRoundHeaders();
            return;
        }

        technician.disabled = false;

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Select technician";

        technician.appendChild(placeholder);

        TECHNICIANS[selectedShift].forEach(name => {
            const option = document.createElement("option");

            option.value = name;
            option.textContent = name;

            technician.appendChild(option);
        });

        if (TECHNICIANS[selectedShift].includes(previousTechnician)) {
            technician.value = previousTechnician;
        }

        updateRoundHeaders();
    }

    shift.addEventListener("change", updateTechnicians);

    // ==========================================
    // OPERATIONAL AREA DROPDOWN
    // ==========================================

    function populateAreaDropdown() {
        findingArea.innerHTML = '<option value="">Select operational area</option>';

        AREAS.forEach(area => {
            const option = document.createElement("option");

            option.value = area;
            option.textContent = area;

            findingArea.appendChild(option);
        });
    }

    // ==========================================
    // INSPECTION TABLE
    // ==========================================

    function buildInspectionTable() {
        inspectionTableBody.innerHTML = "";

        AREAS.forEach((area, areaIndex) => {
            const row = document.createElement("tr");

            const areaCell = document.createElement("td");
            areaCell.textContent = area;

            row.appendChild(areaCell);

            for (let round = 1; round <= 6; round++) {
                const cell = document.createElement("td");

                const select = document.createElement("select");

                select.className = "status-select";
                select.dataset.area = area;
                select.dataset.areaIndex = areaIndex;
                select.dataset.round = round;

                select.setAttribute(
                    "aria-label",
                    `${area}, Round ${round}`
                );

                STATUS_OPTIONS.forEach(status => {
                    const option = document.createElement("option");

                    option.value = status;
                    option.textContent = status;

                    select.appendChild(option);
                });

                select.value = "N";

                applyStatusColor(select);

                select.addEventListener("change", () => {
                    applyStatusColor(select);

                    if (select.value === "W" || select.value === "C") {
                        prepareFindingFromInspection(select);
                    }
                });

                cell.appendChild(select);
                row.appendChild(cell);
            }

            inspectionTableBody.appendChild(row);
        });
    }

    function applyStatusColor(select) {
        select.classList.remove(
            "status-G",
            "status-W",
            "status-C",
            "status-N",
            "status-NA"
        );

        const classCode = select.value === "N/A"
            ? "NA"
            : select.value;

        select.classList.add(`status-${classCode}`);
    }

    // ==========================================
    // PREPARE FINDING FROM INSPECTION
    // ==========================================

    function prepareFindingFromInspection(select) {
        findingSource.value = "Inspection Round";
        findingArea.value = select.dataset.area;
        findingRound.value = select.dataset.round;
        findingSeverity.value = select.value;
        findingTime.value = getLocalTime();

        findingDescription.focus();

        document.getElementById("findings").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // ==========================================
    // FINDINGS
    // ==========================================

    function clearFindingForm() {
        findingSource.value = "Inspection Round";
        findingArea.value = "";
        findingRound.value = "";
        findingTime.value = "";
        findingSeverity.value = "W";
        findingDescription.value = "";
        findingAction.value = "";
    }

    function addFinding() {
        const area = findingArea.value;
        const description = findingDescription.value.trim();

        if (!area) {
            alert("Please select an operational area.");
            findingArea.focus();
            return;
        }

        if (!description) {
            alert("Please enter the finding or incident description.");
            findingDescription.focus();
            return;
        }

        const finding = {
            id: Date.now() + Math.random(),
            source: findingSource.value,
            area: area,
            round: findingRound.value,
            time: findingTime.value,
            severity: findingSeverity.value,
            description: description,
            action: findingAction.value.trim()
        };

        findings.push(finding);

        renderFindings();
        clearFindingForm();
    }

    function removeFinding(id) {
        findings = findings.filter(finding => finding.id !== id);

        renderFindings();
    }

    // ==========================================
    // COMPACT / EXPANDABLE FINDINGS
    // ==========================================

    function renderFindings() {
        findingsList.innerHTML = "";

        if (findings.length === 0) {
            findingsList.innerHTML = `
                <div class="empty-state">
                    No findings recorded yet.
                </div>
            `;
        } else {
            findings.forEach(finding => {
                const card = document.createElement("details");

                card.className = `finding-card severity-${finding.severity}`;

                const severityLabel = finding.severity === "C"
                    ? "CRITICAL"
                    : "WARNING";

                const roundLabel = finding.round
                    ? `Round ${finding.round}`
                    : "Not linked to a round";

                const shortDescription = finding.description.length > 110
                    ? `${finding.description.slice(0, 110)}...`
                    : finding.description;

                card.innerHTML = `
                    <summary class="finding-card-summary">

                        <div class="finding-card-header">
                            <div>
                                <div class="finding-card-title">
                                    ${escapeHTML(finding.area)}
                                </div>

                                <div class="finding-meta">
                                    ${escapeHTML(finding.source)}
                                    · ${escapeHTML(roundLabel)}
                                    · ${escapeHTML(formatTime(finding.time))}
                                </div>

                                <div class="finding-preview">
                                    ${escapeHTML(shortDescription)}
                                </div>
                            </div>

                            <span class="finding-badge ${finding.severity}">
                                ${severityLabel}
                            </span>
                        </div>

                        <div class="finding-expand-label">
                            <span class="expand-closed">＋ View details</span>
                            <span class="expand-open">－ Hide details</span>
                        </div>

                    </summary>

                    <div class="finding-details-content">

                        <p class="finding-description">
                            <strong>Description:</strong><br>
                            ${escapeHTML(finding.description)}
                        </p>

                        <p class="finding-action">
                            <strong>Action Taken:</strong><br>
                            ${finding.action
                                ? escapeHTML(finding.action)
                                : "No action recorded."}
                        </p>

                        <div class="finding-card-footer">
                            <button
                                type="button"
                                class="remove-finding"
                                data-id="${finding.id}">
                                Remove Finding
                            </button>
                        </div>

                    </div>
                `;

                findingsList.appendChild(card);
            });
        }

        updateFindingCounters();
    }

    function updateFindingCounters() {
        const warningTotal = findings.filter(
            item => item.severity === "W"
        ).length;

        const criticalTotal = findings.filter(
            item => item.severity === "C"
        ).length;

        document.getElementById("warningCount").textContent = warningTotal;
        document.getElementById("criticalCount").textContent = criticalTotal;
        document.getElementById("totalFindingCount").textContent = findings.length;
        document.getElementById("overviewFindings").textContent = findings.length;
    }

    saveFindingButton.addEventListener("click", addFinding);
    cancelFindingButton.addEventListener("click", clearFindingForm);

    findingsList.addEventListener("click", event => {
        const button = event.target.closest(".remove-finding");

        if (!button) return;

        const id = Number(button.dataset.id);

        removeFinding(id);
    });

    // ==========================================
    // COLLECT REPORT DATA
    // ==========================================

    function collectReportData() {
        const inspection = [];

        document.querySelectorAll(".inspection-table tbody tr").forEach(row => {
            const cells = row.querySelectorAll("td");
            const area = cells[0].textContent.trim();

            const rounds = [];

            row.querySelectorAll(".status-select").forEach(select => {
                rounds.push({
                    round: Number(select.dataset.round),
                    status: select.value,
                    time: ROUND_SCHEDULES[shift.value]?.[
                        Number(select.dataset.round) - 1
                    ] || ""
                });
            });

            inspection.push({
                area,
                rounds
            });
        });

        return {
            date: reportDate.value,
            shift: shift.value,
            clockNumber: clockNumber.value.trim(),
            technician: technician.value,
            inspection,
            findings: [...findings],
            summary: document.getElementById("summary").value.trim(),
            pending: document.getElementById("pending").value.trim(),
            observations: document.getElementById("observations").value.trim()
        };
    }

    function validateReport(data) {
        if (!data.date) {
            alert("Please select the report date.");
            reportDate.focus();
            return false;
        }

        if (!data.shift) {
            alert("Please select the working shift.");
            shift.focus();
            return false;
        }

        if (!data.clockNumber) {
            alert("Please enter the clock number.");
            clockNumber.focus();
            return false;
        }

        if (!data.technician) {
            alert("Please select the technician name.");
            technician.focus();
            return false;
        }

        return true;
    }

    // ==========================================
    // COMPACT PDF EXPORT
    // ==========================================

    function buildPdfHTML(data) {
        const statusLegend = [
            ["G", "Good"],
            ["W", "Warning"],
            ["C", "Critical"],
            ["N", "Not Checked"],
            ["N/A", "Not Applicable"]
        ];

        const legendHTML = statusLegend.map(([code, label]) => `
            <span class="legend-item">
                <strong class="status-${code.replace("/", "")}">${code}</strong>
                ${label}
            </span>
        `).join("");

        const roundHeadings = (ROUND_SCHEDULES[data.shift] || []).map(
            (time, index) => `
                <th>R${index + 1}<br><small>${time}</small></th>
            `
        ).join("");

        const inspectionRows = data.inspection.map(area => {
            const roundCells = area.rounds.map(round => `
                <td class="status-cell status-${round.status.replace("/", "")}">
                    ${escapeHTML(round.status)}
                </td>
            `).join("");

            return `
                <tr>
                    <td class="area-cell">${escapeHTML(area.area)}</td>
                    ${roundCells}
                </tr>
            `;
        }).join("");

        const warningCount = data.findings.filter(
            item => item.severity === "W"
        ).length;

        const criticalCount = data.findings.filter(
            item => item.severity === "C"
        ).length;

        const findingsRows = data.findings.length
            ? data.findings.map((finding, index) => `
                <tr class="finding-row">
                    <td class="number-cell">${index + 1}</td>
                    <td class="area-finding">
                        <strong>${escapeHTML(finding.area)}</strong>
                        <small>${escapeHTML(finding.source)}</small>
                    </td>
                    <td class="time-cell">
                        ${finding.round
                            ? `Round ${escapeHTML(finding.round)}`
                            : "Manual"}
                        <small>${escapeHTML(formatTime(finding.time))}</small>
                    </td>
                    <td>
                        <span class="severity severity-${finding.severity}">
                            ${finding.severity === "C" ? "CRITICAL" : "WARNING"}
                        </span>
                    </td>
                    <td class="description-cell">
                        ${escapeHTML(finding.description)}
                    </td>
                    <td class="action-cell">
                        ${escapeHTML(finding.action || "No action recorded.")}
                    </td>
                </tr>
            `).join("")
            : `
                <tr>
                    <td colspan="6" class="empty-findings">
                        No findings or incidents were recorded during this shift.
                    </td>
                </tr>
            `;

        return `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Daily Operational Report</title>

<style>
    @page {
        size: A4 landscape;
        margin: 8mm;
    }

    * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
    }

    body {
        font-family: Arial, sans-serif;
        color: #202631;
        margin: 0;
        font-size: 9px;
        line-height: 1.3;
    }

    .report-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 3px solid #d90012;
        padding-bottom: 7px;
    }

    .report-label {
        color: #d90012;
        font-weight: bold;
        font-size: 9px;
        letter-spacing: .8px;
        margin-bottom: 3px;
    }

    h1 {
        font-size: 19px;
        margin: 0;
    }

    .header-subtitle {
        color: #657080;
        margin: 3px 0 0;
        font-size: 9px;
    }

    .header-right {
        text-align: right;
        font-weight: bold;
        font-size: 10px;
    }

    .header-right small {
        display: block;
        color: #657080;
        font-weight: normal;
        margin-top: 3px;
    }

    .metadata {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 7px;
        margin: 9px 0 11px;
    }

    .metadata div {
        border: 1px solid #dce1e8;
        border-radius: 3px;
        padding: 5px 7px;
    }

    .metadata span {
        display: block;
        color: #657080;
        font-size: 7px;
        font-weight: bold;
        margin-bottom: 2px;
    }

    .metadata strong {
        font-size: 9px;
    }

    h2 {
        font-size: 11px;
        margin: 12px 0 5px;
        padding-bottom: 4px;
        border-bottom: 1px solid #d9dee5;
        break-after: avoid;
    }

    .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin: 5px 0 7px;
        font-size: 8px;
    }

    .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .legend-item strong {
        display: inline-grid;
        place-items: center;
        min-width: 18px;
        height: 17px;
        border-radius: 3px;
        padding: 0 3px;
    }

    .status-G {
        background: #e5f5ec;
        color: #16834b;
    }

    .status-W {
        background: #fff3d5;
        color: #a66b00;
    }

    .status-C {
        background: #fde8e8;
        color: #c62828;
    }

    .status-N {
        background: #edf0f3;
        color: #657080;
    }

    .status-NA {
        background: #e5f1fc;
        color: #28629b;
    }

    table {
        width: 100%;
        border-collapse: collapse;
    }

    th, td {
        border: 1px solid #dce1e8;
        padding: 4px 5px;
        vertical-align: middle;
    }

    th {
        background: #f1f3f6;
        font-size: 7.5px;
        text-align: center;
    }

    .inspection-table td {
        text-align: center;
        font-size: 8px;
        padding: 3px;
    }

    .inspection-table .area-cell {
        text-align: left;
        font-weight: bold;
        width: 19%;
    }

    .status-cell {
        font-weight: bold;
    }

    .section-stats {
        display: flex;
        gap: 15px;
        align-items: center;
        margin: 5px 0 7px;
        font-size: 8px;
    }

    .stat strong {
        font-size: 10px;
        margin-left: 2px;
    }

    .stat-warning {
        color: #a66b00;
    }

    .stat-critical {
        color: #c62828;
    }

    .findings-table {
        table-layout: fixed;
    }

    .findings-table th {
        text-align: left;
    }

    .findings-table td {
        font-size: 8px;
        line-height: 1.3;
        overflow-wrap: anywhere;
    }

    .number-cell {
        width: 3%;
        text-align: center;
        color: #657080;
    }

    .area-finding {
        width: 15%;
    }

    .area-finding small,
    .time-cell small {
        display: block;
        color: #657080;
        font-size: 7px;
        margin-top: 2px;
    }

    .time-cell {
        width: 11%;
    }

    .findings-table th:nth-child(4),
    .findings-table td:nth-child(4) {
        width: 10%;
        text-align: center;
    }

    .description-cell {
        width: 30%;
    }

    .action-cell {
        width: 31%;
    }

    .severity {
        display: inline-block;
        padding: 3px 5px;
        border-radius: 3px;
        font-size: 7px;
        font-weight: bold;
        white-space: nowrap;
    }

    .severity-W {
        color: #a66b00;
        background: #fff3d5;
    }

    .severity-C {
        color: #c62828;
        background: #fde8e8;
    }

    .empty-findings {
        text-align: center;
        color: #657080;
        padding: 9px;
    }

    .summary-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 7px;
    }

    .summary-box {
        border: 1px solid #dce1e8;
        border-radius: 3px;
        padding: 6px;
        min-height: 42px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
        font-size: 8px;
    }

    .summary-box strong {
        display: block;
        font-size: 8px;
        margin-bottom: 4px;
        color: #343c48;
    }

    .report-footer {
        margin-top: 10px;
        border-top: 1px solid #ddd;
        padding-top: 5px;
        color: #657080;
        font-size: 7px;
        display: flex;
        justify-content: space-between;
    }

    thead {
        display: table-header-group;
    }

    tr {
        break-inside: avoid;
        page-break-inside: avoid;
    }

    @media print {
        body {
            margin: 0;
        }

        h2 {
            break-after: avoid;
            page-break-after: avoid;
        }

        .findings-table {
            break-inside: auto;
        }
    }
</style>
</head>

<body>

<header class="report-header">
    <div>
        <div class="report-label">INVENTEC PSG · CIM / FIS</div>
        <h1>Daily Operational Report</h1>
        <p class="header-subtitle">IT Monitoring · Daily Inspection</p>
    </div>

    <div class="header-right">
        IT MONITORING
        <small>Shift Inspection Record</small>
    </div>
</header>

<section class="metadata">
    <div>
        <span>REPORT DATE</span>
        <strong>${escapeHTML(formatDate(data.date))}</strong>
    </div>
    <div>
        <span>WORKING SHIFT</span>
        <strong>${escapeHTML(data.shift)}</strong>
    </div>
    <div>
        <span>CLOCK NUMBER</span>
        <strong>${escapeHTML(data.clockNumber)}</strong>
    </div>
    <div>
        <span>TECHNICIAN</span>
        <strong>${escapeHTML(data.technician)}</strong>
    </div>
</section>

<h2>01 · Operational Area Inspection</h2>

<div class="legend">${legendHTML}</div>

<table class="inspection-table">
    <thead>
        <tr>
            <th>Operational Area</th>
            ${roundHeadings}
        </tr>
    </thead>
    <tbody>
        ${inspectionRows}
    </tbody>
</table>

<h2>02 · Findings & Incident Tracking</h2>

<div class="section-stats">
    <span class="stat">
        Total Findings:
        <strong>${data.findings.length}</strong>
    </span>

    <span class="stat stat-warning">
        Warnings:
        <strong>${warningCount}</strong>
    </span>

    <span class="stat stat-critical">
        Critical:
        <strong>${criticalCount}</strong>
    </span>
</div>

<table class="findings-table">
    <thead>
        <tr>
            <th>#</th>
            <th>Operational Area</th>
            <th>Round / Time</th>
            <th>Level</th>
            <th>Description / Finding</th>
            <th>Action Taken</th>
        </tr>
    </thead>
    <tbody>
        ${findingsRows}
    </tbody>
</table>

<h2>03 · Shift Summary</h2>

<div class="summary-grid">
    <div class="summary-box">
        <strong>General Summary</strong>
        ${escapeHTML(data.summary || "No summary provided.")}
    </div>

    <div class="summary-box">
        <strong>Pending Activities</strong>
        ${escapeHTML(data.pending || "No pending activities reported.")}
    </div>

    <div class="summary-box">
        <strong>Additional Observations</strong>
        ${escapeHTML(data.observations || "No additional observations.")}
    </div>
</div>

<footer class="report-footer">
    <span>IT Monitoring System · Inventec PSG · CIM / FIS</span>
    <span>Generated locally by IT Monitoring</span>
</footer>

</body>
</html>
        `;
    }

    function exportPDF() {
        const data = collectReportData();

        if (!validateReport(data)) return;

        const printWindow = window.open("", "_blank");

        if (!printWindow) {
            alert("The PDF window was blocked. Please allow pop-ups for this site and try again.");
            return;
        }

        printWindow.document.open();
        printWindow.document.write(buildPdfHTML(data));
        printWindow.document.close();

        printWindow.onload = () => {
            printWindow.focus();
            printWindow.print();
        };
    }

    // ==========================================
    // CSV EXPORT
    // ==========================================

    function csvEscape(value) {
        const text = String(value ?? "");

        return `"${text.replace(/"/g, '""')}"`;
    }

    function downloadCSV(data) {
        const rows = [];

        rows.push(["DAILY OPERATIONAL REPORT"]);
        rows.push(["Report Date", data.date]);
        rows.push(["Working Shift", data.shift]);
        rows.push(["Clock Number", data.clockNumber]);
        rows.push(["Technician", data.technician]);
        rows.push([]);

        rows.push(["OPERATIONAL AREA INSPECTION"]);

        rows.push([
            "Operational Area",
            ...[1, 2, 3, 4, 5, 6].map(round => `Round ${round}`)
        ]);

        data.inspection.forEach(area => {
            rows.push([
                area.area,
                ...area.rounds.map(round => round.status)
            ]);
        });

        rows.push([]);
        rows.push(["STATUS LEGEND"]);
        rows.push(["G", "Good"]);
        rows.push(["W", "Warning"]);
        rows.push(["C", "Critical"]);
        rows.push(["N", "Not Checked"]);
        rows.push(["N/A", "Not Applicable"]);

        rows.push([]);
        rows.push(["FINDINGS & INCIDENTS"]);

        rows.push([
            "Source",
            "Operational Area",
            "Inspection Round",
            "Time",
            "Severity",
            "Description",
            "Action Taken"
        ]);

        data.findings.forEach(finding => {
            rows.push([
                finding.source,
                finding.area,
                finding.round ? `Round ${finding.round}` : "Not linked to a round",
                finding.time,
                finding.severity === "C" ? "Critical" : "Warning",
                finding.description,
                finding.action
            ]);
        });

        rows.push([]);
        rows.push(["SHIFT SUMMARY"]);
        rows.push(["General Summary", data.summary]);
        rows.push(["Pending Activities", data.pending]);
        rows.push(["Additional Observations", data.observations]);

        const csvContent = "\uFEFF" + rows
            .map(row => row.map(csvEscape).join(","))
            .join("\r\n");

        const blob = new Blob([csvContent], {
            type: "text/csv;charset=utf-8;"
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        const filenameDate = data.date || getLocalDate();

        link.href = url;
        link.download = `IT-Monitoring-Report-${filenameDate}.csv`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    }

    function exportExcel() {
        const data = collectReportData();

        if (!validateReport(data)) return;

        downloadCSV(data);
    }

    // ==========================================
    // EXPORT BUTTON EVENTS
    // ==========================================

    document.getElementById("exportPdf").addEventListener("click", exportPDF);
    document.getElementById("exportExcel").addEventListener("click", exportExcel);

    // ==========================================
    // INITIALIZE APPLICATION
    // ==========================================

    populateAreaDropdown();

    buildInspectionTable();

    updateRoundHeaders();

    updateFindingCounters();

    renderFindings();

});
