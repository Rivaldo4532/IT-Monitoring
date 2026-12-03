document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const AREAS = [
        "PAK HYBRYDA", "FA - HYBRUDA", "RCTO PAK", "RCTO FA", "BODING LINE",
        "POLY ROOM", "POLY LINEA", "DOCKING A", "DOCKING B", "FA-A", "FA-B",
        "PAK-A", "PAK-B", "REPAIR", "SHIPPING", "FRU", "OLAS", "OLCS"
    ];

    const CATEGORIES = [
        "Network", "Hardware", "Software", "Printer",
        "System", "Equipment", "Other"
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
            "06:00 AM", "07:30 AM", "09:00 AM",
            "11:00 AM", "01:00 PM", "03:30 PM"
        ],
        "Second Shift": [
            "03:30 PM", "05:00 PM", "07:00 PM",
            "09:00 PM", "11:00 PM", "11:55 PM"
        ],
        "Third Shift": [
            "12:00 AM", "01:00 AM", "02:00 AM",
            "03:30 AM", "04:30 AM", "06:00 AM"
        ]
    };

    const STATUS_OPTIONS = ["G", "W", "C", "N", "N/A"];

    let findings = [];

    const $ = id => document.getElementById(id);

    const reportDate = $("reportDate");
    const shift = $("shift");
    const clockNumber = $("clockNumber");
    const technician = $("technician");

    const inspectionTableHead = $("inspectionTableHead");
    const inspectionTableBody = $("inspectionTableBody");

    const findingSource = $("findingSource");
    const findingArea = $("findingArea");
    const findingRound = $("findingRound");
    const findingTime = $("findingTime");
    const findingSeverity = $("findingSeverity");
    const findingCategory = $("findingCategory");
    const findingDuration = $("findingDuration");
    const findingDescription = $("findingDescription");
    const findingAction = $("findingAction");

    const findingsList = $("findingsList");


    // =====================================================
    // DATE AND TIME HELPERS
    // =====================================================

    function getLocalDate() {
        const now = new Date();

        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    }

    function getLocalTime() {
        const now = new Date();

        return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function formatDate(value) {
        if (!value) return "Not specified";

        const parts = value.split("-");

        return parts.length === 3
            ? `${parts[2]}/${parts[1]}/${parts[0]}`
            : value;
    }

    function formatTime(value) {
        if (!value) return "Not specified";

        const [hours, minutes] = value.split(":");
        const number = Number(hours);

        return `${String(number % 12 || 12).padStart(2, "0")}:${minutes} ${number >= 12 ? "PM" : "AM"}`;
    }


    // =====================================================
    // SHIFT AND ROUND SCHEDULE
    // =====================================================

    function updateRoundHeaders() {
        const schedule = ROUND_SCHEDULES[shift.value] || [];
        const headers = inspectionTableHead.querySelectorAll("th");

        for (let i = 1; i <= 6; i++) {
            if (!headers[i]) continue;

            headers[i].innerHTML = `
                <span>Round ${i}</span>
                <small class="round-time">
                    ${schedule[i - 1] || "Select shift"}
                </small>
            `;
        }
    }

    function updateTechnicians() {
        const selectedShift = shift.value;
        const previous = technician.value;

        technician.innerHTML = "";

        if (!selectedShift || !TECHNICIANS[selectedShift]) {
            technician.disabled = true;
            technician.innerHTML =
                '<option value="">Select shift first</option>';

            updateRoundHeaders();
            return;
        }

        technician.disabled = false;

        technician.add(new Option("Select technician", ""));

        TECHNICIANS[selectedShift].forEach(name => {
            technician.add(new Option(name, name));
        });

        if (TECHNICIANS[selectedShift].includes(previous)) {
            technician.value = previous;
        }

        updateRoundHeaders();
    }


    // =====================================================
    // DROPDOWNS
    // =====================================================

    function populateDropdown(select, values, placeholder) {
        select.innerHTML = "";

        select.add(new Option(placeholder, ""));

        values.forEach(value => {
            select.add(new Option(value, value));
        });
    }


    // =====================================================
    // INSPECTION TABLE
    // =====================================================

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
                    select.add(new Option(status, status));
                });

                select.value = "N";

                applyStatusColor(select);

                select.addEventListener("change", () => {
                    applyStatusColor(select);

                    if (
                        select.value === "W" ||
                        select.value === "C"
                    ) {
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

        select.classList.add(
            `status-${select.value === "N/A" ? "NA" : select.value}`
        );
    }


    // =====================================================
    // PREPARE FINDING FROM INSPECTION ROUND
    // =====================================================

    function prepareFindingFromInspection(select) {
        findingSource.value = "Inspection Round";
        findingArea.value = select.dataset.area;
        findingRound.value = select.dataset.round;
        findingSeverity.value = select.value;
        findingTime.value = getLocalTime();

        findingDescription.focus();

        $("findings").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }


    // =====================================================
    // CLEAR FINDING FORM
    // =====================================================

    function clearFindingForm() {
        findingSource.value = "Inspection Round";
        findingArea.value = "";
        findingRound.value = "";
        findingTime.value = getLocalTime();
        findingSeverity.value = "W";

        findingCategory.value = "";
        findingDuration.value = "";

        findingDescription.value = "";
        findingAction.value = "";
    }


    // =====================================================
    // ADD FINDING
    // =====================================================

    function addFinding() {
        const area = findingArea.value;
        const category = findingCategory.value;
        const description = findingDescription.value.trim();
        const durationRaw = findingDuration.value;

        if (!area) {
            alert("Please select an operational area.");
            findingArea.focus();
            return;
        }

        if (!category) {
            alert("Please select an incident category.");
            findingCategory.focus();
            return;
        }

        if (
            durationRaw === "" ||
            !Number.isFinite(Number(durationRaw)) ||
            Number(durationRaw) < 0
        ) {
            alert("Please enter a valid duration in minutes (0 or greater).");
            findingDuration.focus();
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
            category: category,
            durationMinutes: Number(durationRaw),

            description: description,
            action: findingAction.value.trim()
        };

        findings.push(finding);

        renderFindings();
        clearFindingForm();
    }


    // =====================================================
    // REMOVE FINDING
    // =====================================================

    function removeFinding(id) {
        findings = findings.filter(item => item.id !== id);

        renderFindings();
    }


    // =====================================================
    // RENDER FINDINGS
    // =====================================================

    function renderFindings() {
        findingsList.innerHTML = "";

        if (!findings.length) {
            findingsList.innerHTML = `
                <div class="empty-state">
                    No findings recorded yet.
                </div>
            `;
        } else {
            findings.forEach(finding => {
                const card = document.createElement("details");

                card.className =
                    `finding-card severity-${finding.severity}`;

                const severityLabel =
                    finding.severity === "C"
                        ? "CRITICAL"
                        : "WARNING";

                const roundLabel = finding.round
                    ? `Round ${finding.round}`
                    : "Not linked to a round";

                const preview =
                    finding.description.length > 110
                        ? `${finding.description.slice(0, 110)}...`
                        : finding.description;

                card.innerHTML = `
                    <summary class="finding-card-summary">

                        <div class="finding-card-header">

                            <div>
                                <div class="finding-card-title">
                                    ${escapeHTML(finding.area)}
                                    ·
                                    ${escapeHTML(finding.category)}
                                </div>

                                <div class="finding-meta">
                                    ${escapeHTML(finding.source)}
                                    ·
                                    ${escapeHTML(roundLabel)}
                                    ·
                                    ${escapeHTML(formatTime(finding.time))}
                                    ·
                                    ${finding.durationMinutes} min
                                </div>

                                <div class="finding-preview">
                                    ${escapeHTML(preview)}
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

                        <p>
                            <strong>Category:</strong>
                            ${escapeHTML(finding.category)}
                        </p>

                        <p>
                            <strong>Duration:</strong>
                            ${finding.durationMinutes} minutes
                        </p>

                        <p class="finding-description">
                            <strong>Description:</strong><br>
                            ${escapeHTML(finding.description)}
                        </p>

                        <p class="finding-action">
                            <strong>Action Taken:</strong><br>
                            ${
                                finding.action
                                    ? escapeHTML(finding.action)
                                    : "No action recorded."
                            }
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


    // =====================================================
    // FINDING COUNTERS
    // =====================================================

    function updateFindingCounters() {
        const warnings = findings.filter(
            item => item.severity === "W"
        ).length;

        const criticals = findings.filter(
            item => item.severity === "C"
        ).length;

        $("warningCount").textContent = warnings;
        $("criticalCount").textContent = criticals;
        $("totalFindingCount").textContent = findings.length;
        $("overviewFindings").textContent = findings.length;
    }


    // =====================================================
    // COLLECT REPORT DATA
    // =====================================================

    function collectReportData() {
        const inspection = [];

        document.querySelectorAll(
            ".inspection-table tbody tr"
        ).forEach(row => {
            const cells = row.querySelectorAll("td");
            const area = cells[0].textContent.trim();

            const rounds = Array.from(
                row.querySelectorAll(".status-select"),
                select => ({
                    round: Number(select.dataset.round),
                    status: select.value,
                    time:
                        ROUND_SCHEDULES[shift.value]?.[
                            Number(select.dataset.round) - 1
                        ] || ""
                })
            );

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

            findings: findings.map(item => ({ ...item })),

            summary: $("summary").value.trim(),
            pending: $("pending").value.trim(),
            observations: $("observations").value.trim()
        };
    }


    // =====================================================
    // VALIDATE REPORT
    // =====================================================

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


    // =====================================================
    // BUILD PDF
    // =====================================================

    function buildPdfHTML(data) {

        const legend = [
            ["G", "Good"],
            ["W", "Warning"],
            ["C", "Critical"],
            ["N", "Not Checked"],
            ["N/A", "Not Applicable"]
        ]
            .map(([code, label]) => `
                <span class="legend-item">
                    <b class="status-${code.replace("/", "")}">
                        ${code}
                    </b>
                    ${label}
                </span>
            `)
            .join("");

        const roundHeaders = (
            ROUND_SCHEDULES[data.shift] || []
        )
            .map((time, index) => `
                <th>
                    R${index + 1}
                    <br>
                    <small>${time}</small>
                </th>
            `)
            .join("");

        const inspectionRows = data.inspection
            .map(area => `
                <tr>
                    <td>
                        <strong>${escapeHTML(area.area)}</strong>
                    </td>

                    ${area.rounds.map(round => `
                        <td class="status-${round.status.replace("/", "")}">
                            ${escapeHTML(round.status)}
                        </td>
                    `).join("")}
                </tr>
            `)
            .join("");

        const warningCount = data.findings.filter(
            item => item.severity === "W"
        ).length;

        const criticalCount = data.findings.filter(
            item => item.severity === "C"
        ).length;

        const findingRows = data.findings.length
            ? data.findings.map((item, index) => `
                <tr>
                    <td>${index + 1}</td>

                    <td>
                        <strong>${escapeHTML(item.area)}</strong>
                        <small>${escapeHTML(item.source)}</small>
                    </td>

                    <td>
                        ${
                            item.round
                                ? `Round ${escapeHTML(item.round)}`
                                : "Manual"
                        }
                        <small>${escapeHTML(formatTime(item.time))}</small>
                    </td>

                    <td>
                        <span class="severity severity-${item.severity}">
                            ${item.severity === "C" ? "CRITICAL" : "WARNING"}
                        </span>
                    </td>

                    <td>${escapeHTML(item.category)}</td>

                    <td>${item.durationMinutes}</td>

                    <td>${escapeHTML(item.description)}</td>

                    <td>${escapeHTML(item.action || "No action recorded.")}</td>
                </tr>
            `).join("")
            : `
                <tr>
                    <td colspan="8" class="empty">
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
                        font-size: 8px;
                        line-height: 1.3;
                    }

                    .header {
                        display: flex;
                        justify-content: space-between;
                        border-bottom: 3px solid #d90012;
                        padding-bottom: 7px;
                    }

                    .red {
                        color: #d90012;
                        font-weight: bold;
                        font-size: 9px;
                        letter-spacing: .8px;
                    }

                    h1 {
                        font-size: 19px;
                        margin: 3px 0;
                    }

                    .muted,
                    small {
                        color: #657080;
                    }

                    .right {
                        text-align: right;
                        font-weight: bold;
                    }

                    .meta {
                        display: grid;
                        grid-template-columns: repeat(4, 1fr);
                        gap: 7px;
                        margin: 9px 0;
                    }

                    .meta div {
                        border: 1px solid #dce1e8;
                        padding: 5px 7px;
                    }

                    .meta span {
                        display: block;
                        color: #657080;
                        font-size: 7px;
                        font-weight: bold;
                    }

                    h2 {
                        font-size: 11px;
                        margin: 12px 0 5px;
                        padding-bottom: 4px;
                        border-bottom: 1px solid #d9dee5;
                    }

                    .legend {
                        display: flex;
                        gap: 10px;
                        margin: 5px 0 7px;
                    }

                    .legend-item {
                        display: flex;
                        align-items: center;
                        gap: 4px;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                        table-layout: fixed;
                    }

                    th,
                    td {
                        border: 1px solid #dce1e8;
                        padding: 4px;
                        vertical-align: middle;
                        overflow-wrap: anywhere;
                    }

                    th {
                        background: #f1f3f6;
                        font-size: 7px;
                        text-align: center;
                    }

                    .inspection td {
                        text-align: center;
                    }

                    .inspection td:first-child {
                        text-align: left;
                        width: 19%;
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

                    .stats {
                        display: flex;
                        gap: 15px;
                        margin: 5px 0 7px;
                    }

                    .findings td {
                        font-size: 7px;
                    }

                    .findings th {
                        text-align: left;
                    }

                    .findings th:nth-child(1) { width: 3%; }
                    .findings th:nth-child(2) { width: 13%; }
                    .findings th:nth-child(3) { width: 10%; }
                    .findings th:nth-child(4) { width: 9%; }
                    .findings th:nth-child(5) { width: 10%; }
                    .findings th:nth-child(6) { width: 7%; }
                    .findings th:nth-child(7) { width: 25%; }
                    .findings th:nth-child(8) { width: 23%; }

                    .findings small {
                        display: block;
                        margin-top: 2px;
                    }

                    .severity {
                        padding: 3px 5px;
                        border-radius: 3px;
                        font-weight: bold;
                        white-space: nowrap;
                    }

                    .severity-W {
                        background: #fff3d5;
                        color: #a66b00;
                    }

                    .severity-C {
                        background: #fde8e8;
                        color: #c62828;
                    }

                    .summary {
                        display: grid;
                        grid-template-columns: repeat(3, 1fr);
                        gap: 7px;
                    }

                    .summary div {
                        border: 1px solid #dce1e8;
                        padding: 6px;
                        min-height: 42px;
                        white-space: pre-wrap;
                        overflow-wrap: anywhere;
                    }

                    .summary b {
                        display: block;
                        margin-bottom: 4px;
                    }

                    footer {
                        margin-top: 10px;
                        border-top: 1px solid #ddd;
                        padding-top: 5px;
                        color: #657080;
                        display: flex;
                        justify-content: space-between;
                        font-size: 7px;
                    }

                    tr {
                        break-inside: avoid;
                        page-break-inside: avoid;
                    }
                </style>
            </head>

            <body>

                <header class="header">
                    <div>
                        <div class="red">INVENTEC PSG · CIM / FIS</div>
                        <h1>Daily Operational Report</h1>
                        <div class="muted">IT Monitoring · Daily Inspection</div>
                    </div>

                    <div class="right">
                        IT MONITORING
                        <small>Shift Inspection Record</small>
                    </div>
                </header>

                <section class="meta">
                    <div>
                        <span>REPORT DATE</span>
                        <b>${escapeHTML(formatDate(data.date))}</b>
                    </div>

                    <div>
                        <span>WORKING SHIFT</span>
                        <b>${escapeHTML(data.shift)}</b>
                    </div>

                    <div>
                        <span>CLOCK NUMBER</span>
                        <b>${escapeHTML(data.clockNumber)}</b>
                    </div>

                    <div>
                        <span>TECHNICIAN</span>
                        <b>${escapeHTML(data.technician)}</b>
                    </div>
                </section>

                <h2>01 · Operational Area Inspection</h2>

                <div class="legend">
                    ${legend}
                </div>

                <table class="inspection">
                    <thead>
                        <tr>
                            <th>Operational Area</th>
                            ${roundHeaders}
                        </tr>
                    </thead>

                    <tbody>
                        ${inspectionRows}
                    </tbody>
                </table>

                <h2>02 · Findings & Incident Tracking</h2>

                <div class="stats">
                    <span>
                        Total Findings:
                        <b>${data.findings.length}</b>
                    </span>

                    <span style="color:#a66b00">
                        Warnings:
                        <b>${warningCount}</b>
                    </span>

                    <span style="color:#c62828">
                        Critical:
                        <b>${criticalCount}</b>
                    </span>
                </div>

                <table class="findings">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Operational Area</th>
                            <th>Round / Time</th>
                            <th>Level</th>
                            <th>Category</th>
                            <th>Duration (min)</th>
                            <th>Description / Finding</th>
                            <th>Action Taken</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${findingRows}
                    </tbody>
                </table>

                <h2>03 · Shift Summary</h2>

                <div class="summary">
                    <div>
                        <b>General Summary</b>
                        ${escapeHTML(data.summary || "No summary provided.")}
                    </div>

                    <div>
                        <b>Pending Activities</b>
                        ${escapeHTML(data.pending || "No pending activities reported.")}
                    </div>

                    <div>
                        <b>Additional Observations</b>
                        ${escapeHTML(data.observations || "No additional observations.")}
                    </div>
                </div>

                <footer>
                    <span>IT Monitoring System · Inventec PSG · CIM / FIS</span>
                    <span>Generated locally by IT Monitoring</span>
                </footer>

            </body>
            </html>
        `;
    }


    // =====================================================
    // EXPORT PDF
    // =====================================================

    function exportPDF() {
        const data = collectReportData();

        if (!validateReport(data)) return;

        const printWindow = window.open("", "_blank");

        if (!printWindow) {
            alert(
                "The PDF window was blocked. Please allow pop-ups for this site and try again."
            );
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


    // =====================================================
    // EXPORT REAL EXCEL WORKBOOK (.XLSX)
    // =====================================================

    function exportExcel() {
        const data = collectReportData();

        if (!validateReport(data)) return;

        if (!window.XLSX) {
            alert(
                "Excel library could not be loaded. Check your internet connection and reload the page."
            );
            return;
        }

        const workbook = XLSX.utils.book_new();


        // -------------------------------------------------
        // SHEET 1: REPORT SUMMARY
        // -------------------------------------------------

        const summaryRows = [
            ["IT MONITORING - DAILY OPERATIONAL REPORT"],

            ["Report Date", data.date],
            ["Working Shift", data.shift],
            ["Clock Number", data.clockNumber],
            ["Technician", data.technician],

            ["Total Findings", data.findings.length],

            [
                "Warnings",
                data.findings.filter(item => item.severity === "W").length
            ],

            [
                "Critical",
                data.findings.filter(item => item.severity === "C").length
            ],

            [],

            ["General Summary", data.summary],
            ["Pending Activities", data.pending],
            ["Additional Observations", data.observations]
        ];


        // -------------------------------------------------
        // SHEET 2: INSPECTION DATA
        // One row per area and round
        // -------------------------------------------------

        const inspectionRows = [[
            "ReportDate",
            "Shift",
            "ClockNumber",
            "Technician",
            "OperationalArea",
            "Round",
            "ScheduledTime",
            "Status"
        ]];

        data.inspection.forEach(area => {
            area.rounds.forEach(round => {
                inspectionRows.push([
                    data.date,
                    data.shift,
                    data.clockNumber,
                    data.technician,
                    area.area,
                    round.round,
                    round.time,
                    round.status
                ]);
            });
        });


        // -------------------------------------------------
        // SHEET 3: FINDINGS DATA
        // Structured columns for future SQL import
        // -------------------------------------------------

        const findingHeaders = [
            "ReportDate",
            "Shift",
            "ClockNumber",
            "Technician",
            "FindingSource",
            "OperationalArea",
            "InspectionRound",
            "Time",
            "Severity",
            "Category",
            "DurationMinutes",
            "Description",
            "ActionTaken"
        ];

        const findingRows = [findingHeaders];

        data.findings.forEach(item => {
            findingRows.push([
                data.date,
                data.shift,
                data.clockNumber,
                data.technician,
                item.source,
                item.area,
                item.round ? Number(item.round) : "",
                item.time,
                item.severity === "C" ? "Critical" : "Warning",
                item.category,
                item.durationMinutes,
                item.description,
                item.action
            ]);
        });


        // -------------------------------------------------
        // CREATE WORKSHEETS
        // -------------------------------------------------

        const summarySheet =
            XLSX.utils.aoa_to_sheet(summaryRows);

        const inspectionSheet =
            XLSX.utils.aoa_to_sheet(inspectionRows);

        const findingsSheet =
            XLSX.utils.aoa_to_sheet(findingRows);


        // -------------------------------------------------
        // COLUMN WIDTHS
        // -------------------------------------------------

        summarySheet["!cols"] = [
            { wch: 25 },
            { wch: 55 }
        ];

        inspectionSheet["!cols"] = [
            { wch: 14 },
            { wch: 16 },
            { wch: 14 },
            { wch: 24 },
            { wch: 22 },
            { wch: 9 },
            { wch: 16 },
            { wch: 12 }
        ];

        findingsSheet["!cols"] = [
            { wch: 14 },
            { wch: 16 },
            { wch: 14 },
            { wch: 24 },
            { wch: 20 },
            { wch: 22 },
            { wch: 14 },
            { wch: 10 },
            { wch: 12 },
            { wch: 16 },
            { wch: 16 },
            { wch: 45 },
            { wch: 45 }
        ];


        // -------------------------------------------------
        // ADD SHEETS TO WORKBOOK
        // -------------------------------------------------

        XLSX.utils.book_append_sheet(
            workbook,
            summarySheet,
            "Report Summary"
        );

        XLSX.utils.book_append_sheet(
            workbook,
            inspectionSheet,
            "Inspection Data"
        );

        XLSX.utils.book_append_sheet(
            workbook,
            findingsSheet,
            "Findings Data"
        );


        // -------------------------------------------------
        // DOWNLOAD EXCEL FILE
        // -------------------------------------------------

        XLSX.writeFile(
            workbook,
            `IT-Monitoring-Report-${data.date || getLocalDate()}.xlsx`
        );
    }


    // =====================================================
    // EVENT LISTENERS
    // =====================================================

    shift.addEventListener("change", updateTechnicians);

    $("saveFinding").addEventListener("click", addFinding);

    $("cancelFinding").addEventListener("click", clearFindingForm);

    findingsList.addEventListener("click", event => {
        const button = event.target.closest(".remove-finding");

        if (button) {
            removeFinding(Number(button.dataset.id));
        }
    });

    $("exportPdf").addEventListener("click", exportPDF);

    $("exportExcel").addEventListener("click", exportExcel);


    // =====================================================
    // INITIALIZATION
    // =====================================================

    reportDate.value = getLocalDate();

    findingTime.value = getLocalTime();

    populateDropdown(
        findingArea,
        AREAS,
        "Select operational area"
    );

    populateDropdown(
        findingCategory,
        CATEGORIES,
        "Select incident category"
    );

    buildInspectionTable();

    updateRoundHeaders();

    updateFindingCounters();

    renderFindings();

});
