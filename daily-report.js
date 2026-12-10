
document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    // =====================================================
    // CONFIGURATION
    // =====================================================

    const AREAS = [
        "PAK HYBRYDA", "FA - HYBRUDA", "RCTO PAK", "RCTO FA",
        "BODING LINE", "POLY ROOM", "POLY LINEA", "DOCKING A",
        "DOCKING B", "FA-A", "FA-B", "PAK-A", "PAK-B",
        "REPAIR", "SHIPPING", "FRU", "OLAS", "OLCS", "TV'S"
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

    // ROUND SCHEDULES - DO NOT CHANGE
    const ROUND_SCHEDULES = {
        "First Shift": [
            "06:00 AM",
            "08:00 AM",
            "10:00 AM",
            "12:00 AM",
            "02:00 PM",
            "03:30 PM"
        ],
        "Second Shift": [
            "04:00 PM",
            "06:00 PM",
            "08:00 PM",
            "10:00 PM",
            "11:55 PM"
        ],
        "Third Shift": [
            "12:00 AM",
            "02:00 AM",
            "04:00 AM",
            "06:00 AM"
        ]
    };

    const STATUS_OPTIONS = [
        { value: "G", label: "G" },
        { value: "W", label: "W" },
        { value: "C", label: "C" },
        { value: "U", label: "U" },
        { value: "N", label: "N" },
        { value: "NR", label: "NR" }
    ];

    const JSON_FORMAT = "inventec-it-monitoring-report";
    const JSON_VERSION = 1;

    // LOCAL STORAGE
    const STORAGE_KEY = "inventec_it_monitoring_draft_v1";
    let isRestoringDraft = false;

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
    const findingDowntime = $("findingDowntime");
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

    function getRoundCount(selectedShift = shift.value) {
        return (
            ROUND_SCHEDULES[selectedShift]?.length ||
            ROUND_SCHEDULES["First Shift"].length
        );
    }

    // =====================================================
    // ROUND HEADERS
    // =====================================================

    function updateRoundHeaders() {
        const schedule =
            ROUND_SCHEDULES[shift.value] ||
            ROUND_SCHEDULES["First Shift"];

        if (!inspectionTableHead) return;

        let headerRow = inspectionTableHead.querySelector("tr");

        if (!headerRow) {
            inspectionTableHead.innerHTML = "<tr></tr>";
            headerRow = inspectionTableHead.querySelector("tr");
        }

        headerRow.innerHTML = "";

        const areaHeader = document.createElement("th");
        areaHeader.textContent = "Operational Area";
        headerRow.appendChild(areaHeader);

        schedule.forEach((time, index) => {
            const th = document.createElement("th");

            const title = document.createElement("span");
            title.textContent = `Round ${index + 1}`;

            const timeLabel = document.createElement("small");
            timeLabel.className = "round-time";
            timeLabel.textContent = time;

            th.appendChild(title);
            th.appendChild(document.createElement("br"));
            th.appendChild(timeLabel);

            headerRow.appendChild(th);
        });
    }

    function updateFindingRoundOptions() {
        if (!findingRound) return;

        const count = shift.value ? getRoundCount() : 0;
        const previous = Number(findingRound.value);

        findingRound.innerHTML = "";
        findingRound.add(new Option("Not linked to a round", ""));

        for (let i = 1; i <= count; i++) {
            findingRound.add(new Option(`Round ${i}`, String(i)));
        }

        if (previous >= 1 && previous <= count) {
            findingRound.value = String(previous);
        }
    }

    function updateTechnicians() {
        const selectedShift = shift.value;
        const previous = technician.value;

        technician.innerHTML = "";

        if (!selectedShift || !TECHNICIANS[selectedShift]) {
            technician.disabled = true;
            technician.add(new Option("Select shift first", ""));
        } else {
            technician.disabled = false;
            technician.add(new Option("Select technician", ""));

            TECHNICIANS[selectedShift].forEach(name => {
                technician.add(new Option(name, name));
            });

            if (TECHNICIANS[selectedShift].includes(previous)) {
                technician.value = previous;
            }
        }

        updateFindingRoundOptions();
        updateRoundHeaders();

        const overviewRounds = $("overviewRounds");

        if (overviewRounds) {
            overviewRounds.textContent = getRoundCount();
        }
    }

    // =====================================================
    // DROPDOWNS
    // =====================================================

    function populateDropdown(select, values, placeholder) {
        if (!select) return;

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
        if (!inspectionTableBody) return;

        inspectionTableBody.innerHTML = "";

        const roundCount = getRoundCount();

        AREAS.forEach((area, areaIndex) => {
            const row = document.createElement("tr");

            const areaCell = document.createElement("td");
            areaCell.textContent = area;
            row.appendChild(areaCell);

            for (let round = 1; round <= roundCount; round++) {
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
                    select.add(new Option(status.label, status.value));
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

        updateRoundHeaders();
    }

    // =====================================================
    // STATUS COLORS
    // =====================================================

    function applyStatusColor(select) {
        select.classList.remove(
            "status-G",
            "status-W",
            "status-C",
            "status-U",
            "status-N",
            "status-NR",
            "status-NA"
        );

        select.classList.add(`status-${select.value}`);
    }

    // =====================================================
    // PREPARE FINDING FROM INSPECTION ROUND
    // =====================================================

    function prepareFindingFromInspection(select) {
        findingSource.value = "Inspection Round";
        findingArea.value = select.dataset.area;

        findingRound.value = shift.value
            ? select.dataset.round
            : "";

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
        findingDowntime.value = "0";
        findingDescription.value = "";
        findingAction.value = "";
    }

    // =====================================================
    // START NEW REPORT
    // =====================================================

    function startNewReport() {
        const confirmed = confirm(
            "Are you sure you want to start a new report?\n\n" +
            "The current report will be cleared. Make sure you have exported it first."
        );

        if (!confirmed) return;

        isRestoringDraft = true;

        try {
            // Clear report information
            reportDate.value = getLocalDate();
            shift.value = "";
            clockNumber.value = "";
            technician.value = "";

            // Clear all findings
            findings = [];

            // Reset technician and inspection table
            updateTechnicians();
            buildInspectionTable();

            // Clear finding form
            clearFindingForm();

            // Clear summary fields
            $("summary").value = "";
            $("pending").value = "";
            $("observations").value = "";

            // Refresh dashboard counters
            renderFindings();
            updateFindingCounters();

        } finally {
            isRestoringDraft = false;
        }

        // Replace previous draft with a clean report
        localStorage.removeItem(STORAGE_KEY);
        saveDraft();

        // Return to top
        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

        alert("New report started successfully!");
    }

    // =====================================================
    // ADD FINDING
    // =====================================================

    function addFinding() {
        const area = findingArea.value;
        const category = findingCategory.value;
        const description = findingDescription.value.trim();
        const durationRaw = findingDuration.value;
        const downtimeRaw = findingDowntime.value;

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

        if (
            downtimeRaw === "" ||
            !Number.isFinite(Number(downtimeRaw)) ||
            Number(downtimeRaw) < 0
        ) {
            alert("Please enter valid production downtime in minutes (0 or greater).");
            findingDowntime.focus();
            return;
        }

        if (!description) {
            alert("Please enter the finding or incident description.");
            findingDescription.focus();
            return;
        }

        findings.push({
            id: Date.now() + Math.random(),
            source: findingSource.value,
            area,
            round: findingRound.value,
            time: findingTime.value,
            severity: findingSeverity.value,
            category,
            durationMinutes: Number(durationRaw),
            downtimeMinutes: Number(downtimeRaw),
            description,
            action: findingAction.value.trim()
        });

        renderFindings();
        clearFindingForm();
        saveDraft();
    }

    // =====================================================
    // REMOVE FINDING
    // =====================================================

    function removeFinding(id) {
        findings = findings.filter(item => item.id !== id);
        renderFindings();
        saveDraft();
    }

    // =====================================================
    // RENDER FINDINGS
    // =====================================================

    function renderFindings() {
        if (!findingsList) return;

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
                        : finding.severity === "W"
                            ? "WARNING"
                            : "UPDATE";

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
                                    ${finding.durationMinutes} min resolution · ${Number(finding.downtimeMinutes || 0)} min downtime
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
                            <strong>Resolution Time:</strong>
                            ${finding.durationMinutes} minutes
                        </p>

                        <p>
                            <strong>Production Downtime:</strong>
                            ${Number(finding.downtimeMinutes || 0)} minutes
                        </p>

                        <p class="finding-description">
                            <strong>Description:</strong><br>
                            ${escapeHTML(finding.description)}
                        </p>

                        <p class="finding-action">
                            <strong>Action Taken:</strong><br>
                            ${finding.action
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
                select => {
                    const roundNumber = Number(select.dataset.round);

                    return {
                        round: roundNumber,
                        status: select.value,
                        time:
                            ROUND_SCHEDULES[shift.value]?.[
                                roundNumber - 1
                            ] || ""
                    };
                }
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
    // LOCAL STORAGE - AUTO SAVE AND RESTORE
    // =====================================================

    function saveDraft() {
        if (isRestoringDraft) return;

        try {
            const draft = {
                version: 1,
                savedAt: new Date().toISOString(),
                report: collectReportData(),
                findingForm: {
                    source: findingSource.value,
                    area: findingArea.value,
                    round: findingRound.value,
                    time: findingTime.value,
                    severity: findingSeverity.value,
                    category: findingCategory.value,
                    duration: findingDuration.value,
                    downtime: findingDowntime.value,
                    description: findingDescription.value,
                    action: findingAction.value
                }
            };

            localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
        } catch (error) {
            console.warn("Unable to save the local report draft:", error);
        }
    }

    function loadDraft() {
        let draft;

        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (!saved) return false;

            draft = JSON.parse(saved);
        } catch (error) {
            console.warn("Unable to read the local report draft:", error);
            return false;
        }

        const data = draft?.report;

        if (
            !data ||
            !Array.isArray(data.inspection) ||
            !Array.isArray(data.findings)
        ) {
            console.warn("The saved local report draft has an invalid format.");
            return false;
        }

        isRestoringDraft = true;

        try {
            reportDate.value = data.date || getLocalDate();
            shift.value = TECHNICIANS[data.shift] ? data.shift : "";

            updateTechnicians();
            buildInspectionTable();

            clockNumber.value = data.clockNumber || "";
            technician.value = data.technician || "";

            document.querySelectorAll(".status-select").forEach(select => {
                const area = data.inspection.find(
                    item => item && item.area === select.dataset.area
                );

                const round = area?.rounds?.find(
                    item => Number(item.round) === Number(select.dataset.round)
                );

                const validStatuses = STATUS_OPTIONS.map(item => item.value);

                if (round && validStatuses.includes(round.status)) {
                    select.value = round.status;
                    applyStatusColor(select);
                }
            });

            findings = data.findings
                .filter(item => item && typeof item === "object")
                .map(item => ({
                    id: Number.isFinite(Number(item.id)) && item.id !== null
                        ? Number(item.id)
                        : Date.now() + Math.random(),
                    source: item.source || "Manual Report",
                    area: item.area || "",
                    round: item.round ? String(item.round) : "",
                    time: item.time || "",
                    severity: ["W", "C", "U"].includes(item.severity)
                        ? item.severity
                        : "W",
                    category: item.category || "Other",
                    durationMinutes: Number(item.durationMinutes) || 0,
                    downtimeMinutes: Number(item.downtimeMinutes) || 0,
                    description: item.description || "",
                    action: item.action || ""
                }));

            $("summary").value = data.summary || "";
            $("pending").value = data.pending || "";
            $("observations").value = data.observations || "";

            const form = draft.findingForm || {};
            findingSource.value = form.source || "Inspection Round";
            findingArea.value = form.area || "";
            findingRound.value = form.round || "";
            findingTime.value = form.time || getLocalTime();
            findingSeverity.value = form.severity || "W";
            findingCategory.value = form.category || "";
            findingDuration.value = form.duration ?? "";
            findingDowntime.value = form.downtime ?? "0";
            findingDescription.value = form.description || "";
            findingAction.value = form.action || "";

            updateRoundHeaders();
            updateFindingRoundOptions();
            updateFindingCounters();
            renderFindings();

            return true;
        } catch (error) {
            console.warn("Unable to restore the local report draft:", error);
            return false;
        } finally {
            isRestoringDraft = false;
        }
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
            ["U", "Update"],
            ["N", "Not Checked"],
            ["NR", "Not Running"]
        ].map(([code, label]) => `
            <span class="legend-item">
                <b class="status-${code}">${code}</b>
                ${label}
            </span>
        `).join("");

        const schedule = ROUND_SCHEDULES[data.shift] || [];

        const roundHeaders = schedule.map(
            (time, index) => `
                <th>
                    R${index + 1}
                    <br>
                    <small>${escapeHTML(time)}</small>
                </th>
            `
        ).join("");

        const inspectionRows = data.inspection.map(area => `
            <tr>
                <td><strong>${escapeHTML(area.area)}</strong></td>

                ${area.rounds.map(round => `
                    <td class="status-${escapeHTML(round.status)}">
                        ${escapeHTML(round.status)}
                    </td>
                `).join("")}
            </tr>
        `).join("");

        const warningCount = data.findings.filter(
            item => item.severity === "W"
        ).length;

        const criticalCount = data.findings.filter(
            item => item.severity === "C"
        ).length;

        const totalDowntime = data.findings.reduce(
            (total, item) => total + Number(item.downtimeMinutes || 0), 0
        );

        const findingRows = data.findings.length
            ? data.findings.map((item, index) => `
                <tr>
                    <td>${index + 1}</td>

                    <td>
                        <strong>${escapeHTML(item.area)}</strong>
                        <small>${escapeHTML(item.source)}</small>
                    </td>

                    <td>
                        ${item.round
                            ? `Round ${escapeHTML(item.round)}`
                            : "Manual"
                        }
                        <small>${escapeHTML(formatTime(item.time))}</small>
                    </td>

                    <td>
                        <span class="severity severity-${escapeHTML(item.severity)}">
                            ${item.severity === "C"
                                ? "CRITICAL"
                                : item.severity === "W"
                                    ? "WARNING"
                                    : "UPDATE"
                            }
                        </span>
                    </td>

                    <td>${escapeHTML(item.category)}</td>
                    <td>${escapeHTML(item.durationMinutes)}</td>
                    <td>${escapeHTML(Number(item.downtimeMinutes || 0))}</td>
                    <td>${escapeHTML(item.description)}</td>
                    <td>${escapeHTML(item.action || "No action recorded.")}</td>
                </tr>
            `).join("")
            : `
                <tr>
                    <td colspan="9" class="empty">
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

.muted, small {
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
    flex-wrap: wrap;
    gap: 10px;
    margin: 5px 0 7px;
}

.legend-item {
    display: flex;
    align-items: center;
    gap: 4px;
}

.legend-item b {
    display: inline-block;
    min-width: 22px;
    padding: 3px 5px;
    text-align: center;
    border-radius: 3px;
}

table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
}

th, td {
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

.status-U {
    background: #e5f1fc;
    color: #28629b;
}

.status-N {
    background: #edf0f3;
    color: #657080;
}

.status-NR {
    background: #e8eaed;
    color: #515b68;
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
.findings th:nth-child(6) { width: 8%; }
.findings th:nth-child(7) { width: 8%; }
.findings th:nth-child(8) { width: 23%; }
.findings th:nth-child(9) { width: 20%; }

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

<div class="legend">${legend}</div>

<table class="inspection">
    <thead>
        <tr>
            <th>Operational Area</th>
            ${roundHeaders}
        </tr>
    </thead>
    <tbody>${inspectionRows}</tbody>
</table>

<h2>02 · Findings & Incident Tracking</h2>

<div class="stats">
    <span>Total Findings: <b>${data.findings.length}</b></span>
    <span style="color:#a66b00">Warnings: <b>${warningCount}</b></span>
    <span style="color:#c62828">Critical: <b>${criticalCount}</b></span>
    <span>Production Downtime: <b>${totalDowntime} min</b></span>
</div>

<table class="findings">
    <thead>
        <tr>
            <th>#</th>
            <th>Operational Area</th>
            <th>Round / Time</th>
            <th>Level</th>
            <th>Category</th>
            <th>Resolution (min)</th>
            <th>Downtime (min)</th>
            <th>Description / Finding</th>
            <th>Action Taken</th>
        </tr>
    </thead>
    <tbody>${findingRows}</tbody>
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
</html>`;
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
    // EXPORT EXCEL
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
            [
                "Total Resolution Minutes",
                data.findings.reduce((sum, item) => sum + Number(item.durationMinutes || 0), 0)
            ],
            [
                "Total Production Downtime Minutes",
                data.findings.reduce((sum, item) => sum + Number(item.downtimeMinutes || 0), 0)
            ],
            [],
            ["General Summary", data.summary],
            ["Pending Activities", data.pending],
            ["Additional Observations", data.observations]
        ];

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

        const findingRows = [[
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
            "ResolutionMinutes",
            "DowntimeMinutes",
            "Description",
            "ActionTaken"
        ]];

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
                item.severity === "C"
                    ? "Critical"
                    : item.severity === "W"
                        ? "Warning"
                        : "Update",
                item.category,
                item.durationMinutes,
                Number(item.downtimeMinutes || 0),
                item.description,
                item.action
            ]);
        });

        const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
        const inspectionSheet = XLSX.utils.aoa_to_sheet(inspectionRows);
        const findingsSheet = XLSX.utils.aoa_to_sheet(findingRows);

        const sqlIncidentRows = [[
            "ReportDate", "Shift", "ClockNumber", "Technician",
            "FindingSource", "OperationalArea", "InspectionRound",
            "IncidentTime", "Severity", "Category",
            "ResolutionMinutes", "DowntimeMinutes",
            "ProductionStopped", "Description", "ActionTaken"
        ]];

        const sqlDowntimeRows = [[
            "ReportDate", "Shift", "ClockNumber", "Technician",
            "OperationalArea", "InspectionRound", "IncidentTime",
            "Category", "Severity", "DowntimeMinutes",
            "ResolutionMinutes", "Description", "ActionTaken"
        ]];

        data.findings.forEach(item => {
            const downtime = Number(item.downtimeMinutes || 0);
            const resolution = Number(item.durationMinutes || 0);

            const severity = item.severity === "C"
                ? "Critical"
                : item.severity === "W" ? "Warning" : "Update";

            sqlIncidentRows.push([
                data.date, data.shift, data.clockNumber, data.technician,
                item.source || "", item.area, item.round ? Number(item.round) : "",
                item.time || "", severity, item.category,
                resolution, downtime, downtime > 0 ? "YES" : "NO",
                item.description, item.action || ""
            ]);

            sqlDowntimeRows.push([
                data.date, data.shift, data.clockNumber, data.technician,
                item.area, item.round ? Number(item.round) : "",
                item.time || "", item.category, severity, downtime,
                resolution, item.description, item.action || ""
            ]);
        });

        const sqlIncidentsSheet = XLSX.utils.aoa_to_sheet(sqlIncidentRows);
        const sqlDowntimeSheet = XLSX.utils.aoa_to_sheet(sqlDowntimeRows);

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
            { wch: 16 },
            { wch: 45 },
            { wch: 45 }
        ];

        sqlIncidentsSheet["!cols"] = [
            { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 24 },
            { wch: 20 }, { wch: 22 }, { wch: 14 }, { wch: 12 },
            { wch: 12 }, { wch: 16 }, { wch: 18 }, { wch: 16 },
            { wch: 16 }, { wch: 45 }, { wch: 45 }
        ];

        sqlDowntimeSheet["!cols"] = [
            { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 24 },
            { wch: 22 }, { wch: 14 }, { wch: 12 }, { wch: 16 },
            { wch: 12 }, { wch: 16 }, { wch: 18 }, { wch: 45 },
            { wch: 45 }
        ];

        XLSX.utils.book_append_sheet(workbook, summarySheet, "Report Summary");
        XLSX.utils.book_append_sheet(workbook, inspectionSheet, "Inspection Data");
        XLSX.utils.book_append_sheet(workbook, findingsSheet, "Findings Data");
        XLSX.utils.book_append_sheet(workbook, sqlIncidentsSheet, "SQL_Incidents");
        XLSX.utils.book_append_sheet(workbook, sqlDowntimeSheet, "SQL_Downtime");

        XLSX.writeFile(
            workbook,
            `IT-Monitoring-Report-${data.date || getLocalDate()}.xlsx`
        );
    }

    // =====================================================
    // JSON EXPORT
    // =====================================================

    function exportJSON() {
        const data = collectReportData();

        if (!validateReport(data)) return;

        const payload = {
            format: JSON_FORMAT,
            version: JSON_VERSION,
            exportedAt: new Date().toISOString(),
            report: data
        };

        const blob = new Blob(
            [JSON.stringify(payload, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `IT-Monitoring-Report-${data.date}.json`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    }

    // =====================================================
    // JSON VALIDATION
    // =====================================================

    function validateImportedReport(payload) {
        if (
            !payload ||
            payload.format !== JSON_FORMAT ||
            payload.version !== JSON_VERSION ||
            !payload.report
        ) {
            throw new Error("Invalid report file or unsupported version.");
        }

        const data = payload.report;

        if (
            typeof data.date !== "string" ||
            typeof data.shift !== "string" ||
            typeof data.clockNumber !== "string" ||
            typeof data.technician !== "string" ||
            !Array.isArray(data.inspection) ||
            !Array.isArray(data.findings)
        ) {
            throw new Error("The report file is missing required information.");
        }

        if (
            !Object.prototype.hasOwnProperty.call(ROUND_SCHEDULES, data.shift)
        ) {
            throw new Error("The report contains an invalid shift.");
        }

        if (
            data.technician &&
            !TECHNICIANS[data.shift].includes(data.technician)
        ) {
            throw new Error("The technician does not belong to the selected shift.");
        }

        const expectedRounds = ROUND_SCHEDULES[data.shift].length;
        const importedAreas = new Set();

        data.inspection.forEach(area => {
            if (
                !area ||
                !AREAS.includes(area.area) ||
                importedAreas.has(area.area) ||
                !Array.isArray(area.rounds)
            ) {
                throw new Error("The inspection data contains an invalid area.");
            }

            importedAreas.add(area.area);

            if (area.rounds.length !== expectedRounds) {
                throw new Error(
                    `Every area must contain exactly ${expectedRounds} rounds for ${data.shift}.`
                );
            }

            const importedRounds = new Set();

            area.rounds.forEach(round => {
                const roundNumber = Number(round?.round);

                if (
                    !round ||
                    !Number.isInteger(roundNumber) ||
                    roundNumber < 1 ||
                    roundNumber > expectedRounds ||
                    importedRounds.has(roundNumber) ||
                    !STATUS_OPTIONS.some(status => status.value === round.status)
                ) {
                    throw new Error("The report contains an invalid round or status.");
                }

                importedRounds.add(roundNumber);
            });

            if (importedRounds.size !== expectedRounds) {
                throw new Error("One or more inspection rounds are missing.");
            }
        });

        if (importedAreas.size !== AREAS.length) {
            throw new Error(
                `The report must contain all ${AREAS.length} operational areas.`
            );
        }

        data.findings.forEach(item => {
            if (
                !item ||
                !AREAS.includes(item.area) ||
                !CATEGORIES.includes(item.category) ||
                !["W", "C", "U"].includes(item.severity) ||
                typeof item.description !== "string" ||
                !item.description.trim() ||
                !Number.isFinite(Number(item.durationMinutes)) ||
                Number(item.durationMinutes) < 0 ||
                (item.downtimeMinutes !== undefined &&
                    (!Number.isFinite(Number(item.downtimeMinutes)) || Number(item.downtimeMinutes) < 0))
            ) {
                throw new Error("The report contains an invalid finding.");
            }

            if (
                item.round &&
                (
                    !Number.isInteger(Number(item.round)) ||
                    Number(item.round) < 1 ||
                    Number(item.round) > expectedRounds
                )
            ) {
                throw new Error("A finding is linked to a round that does not exist in this shift.");
            }
        });

        return data;
    }

    // =====================================================
    // APPLY IMPORTED REPORT
    // =====================================================

    function applyImportedReport(data) {
        reportDate.value = data.date || "";
        shift.value = data.shift || "";

        updateTechnicians();
        buildInspectionTable();

        clockNumber.value = data.clockNumber || "";
        technician.value = data.technician || "";

        document.querySelectorAll(".status-select").forEach(select => {
            const area = data.inspection.find(
                item => item.area === select.dataset.area
            );

            const round = area?.rounds.find(
                item => Number(item.round) === Number(select.dataset.round)
            );

            if (round) {
                select.value = round.status;
                applyStatusColor(select);
            }
        });

        findings = data.findings.map(item => ({
            id: Number.isFinite(Number(item.id)) && item.id !== null
                ? Number(item.id)
                : Date.now() + Math.random(),

            source: item.source || "Manual Report",
            area: item.area,
            round: item.round ? String(item.round) : "",
            time: item.time || "",
            severity: item.severity,
            category: item.category,
            durationMinutes: Number(item.durationMinutes),
            downtimeMinutes: Number(item.downtimeMinutes || 0),
            description: item.description,
            action: item.action || ""
        }));

        $("summary").value = data.summary || "";
        $("pending").value = data.pending || "";
        $("observations").value = data.observations || "";

        clearFindingForm();
        renderFindings();
        updateRoundHeaders();
        updateFindingRoundOptions();
        saveDraft();
    }

    // =====================================================
    // IMPORT JSON FILE
    // =====================================================

    function importJSONFile(file) {
        if (!file) return;

        const reader = new FileReader();

        reader.onload = event => {
            try {
                const payload = JSON.parse(event.target.result);
                const data = validateImportedReport(payload);

                const confirmed = confirm(
                    "Importing this report will replace the information currently displayed. Continue?"
                );

                if (!confirmed) return;

                applyImportedReport(data);

                alert("Report imported successfully.");
            } catch (error) {
                alert(`Unable to import report:\n${error.message}`);
            }
        };

        reader.onerror = () => {
            alert("The selected file could not be read.");
        };

        reader.readAsText(file);
    }

    // =====================================================
    // EVENT LISTENERS
    // =====================================================

    shift.addEventListener("change", () => {
        updateTechnicians();
        buildInspectionTable();
        saveDraft();
    });

    document.addEventListener("input", event => {
        if (event.target.matches("input, textarea, select")) {
            saveDraft();
        }
    });

    document.addEventListener("change", event => {
        if (event.target.matches("input, textarea, select")) {
            saveDraft();
        }
    });

    $("saveFinding").addEventListener("click", addFinding);

    $("cancelFinding").addEventListener("click", () => {
        clearFindingForm();
        saveDraft();
    });

    findingsList.addEventListener("click", event => {
        const button = event.target.closest(".remove-finding");

        if (button) {
            removeFinding(Number(button.dataset.id));
        }
    });

    $("exportPdf").addEventListener("click", exportPDF);
    $("exportExcel").addEventListener("click", exportExcel);

    // =====================================================
    // NEW REPORT BUTTON
    // =====================================================

    const exportPdfButton = $("exportPdf");

    if (exportPdfButton && !$("newReportButton")) {
        const newReportButton = document.createElement("button");

        newReportButton.type = "button";
        newReportButton.id = "newReportButton";
        newReportButton.textContent = "+ New Report";
        newReportButton.className = exportPdfButton.className;
        newReportButton.style.marginRight = "8px";

        newReportButton.addEventListener("click", startNewReport);

        exportPdfButton.parentElement.insertBefore(
            newReportButton,
            exportPdfButton
        );
    }

    // =====================================================
    // JSON IMPORT / EXPORT BUTTONS
    // =====================================================

    const exportJsonButton = $("exportJson");
    const importJsonButton = $("importJson");
    const importJsonFile = $("importJsonFile");

    if (exportJsonButton) {
        exportJsonButton.addEventListener("click", exportJSON);
    }

    if (importJsonButton && importJsonFile) {
        importJsonButton.addEventListener("click", () => {
            importJsonFile.click();
        });

        importJsonFile.addEventListener("change", () => {
            const file = importJsonFile.files[0];

            if (file) {
                importJSONFile(file);
            }

            importJsonFile.value = "";
        });
    }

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

    updateTechnicians();
    buildInspectionTable();

    updateFindingCounters();
    renderFindings();

    if (!loadDraft()) {
        saveDraft();
    }
});
