export const categories = [
  "A01",
  "A02",
  "A03",
  "A04",
  "A05",
  "A06",
  "A07",
  "A08",
  "A09",
  "A10",
  "Lainnya",
] as const;
const owasp: Record<string, [string, string]> = {
  A01: ["Broken Access Control", "Kontrol akses rusak"],
  A02: ["Cryptographic Failures", "Kegagalan kriptografi"],
  A03: ["Injection", "Injeksi"],
  A04: ["Insecure Design", "Desain tidak aman"],
  A05: ["Security Misconfiguration", "Konfigurasi keamanan salah"],
  A06: [
    "Vulnerable and Outdated Components",
    "Komponen rentan dan usang",
  ],
  A07: [
    "Identification and Authentication Failures",
    "Kegagalan identifikasi dan autentikasi",
  ],
  A08: [
    "Software and Data Integrity Failures",
    "Kegagalan integritas data dan perangkat lunak",
  ],
  A09: [
    "Security Logging and Monitoring Failures",
    "Kegagalan pencatatan dan pemantauan keamanan",
  ],
  A10: [
    "Server-Side Request Forgery",
    "Pemalsuan permintaan sisi server",
  ],
  Lainnya: ["Outside OWASP Top 10", "Di luar OWASP Top 10"],
};
export const cwes: Record<string, string> = {
  "CWE-20": "Improper Input Validation",
  "CWE-22": "Path Traversal",
  "CWE-77": "Command Injection",
  "CWE-78": "OS Command Injection",
  "CWE-79": "Cross-site Scripting",
  "CWE-89": "SQL Injection",
  "CWE-94": "Code Injection",
  "CWE-119": "Memory Buffer Bounds",
  "CWE-125": "Out-of-bounds Read",
  "CWE-190": "Integer Overflow or Wraparound",
  "CWE-200": "Exposure of Sensitive Information to an Unauthorized Actor",
  "CWE-209": "Error Message Contains Sensitive Information",
  "CWE-256": "Unprotected Storage of Credentials",
  "CWE-259": "Use of Hard-coded Password",
  "CWE-269": "Improper Privilege Management",
  "CWE-287": "Improper Authentication",
  "CWE-306": "Missing Authentication for Critical Function",
  "CWE-312": "Cleartext Storage of Sensitive Information",
  "CWE-319": "Cleartext Transmission of Sensitive Information",
  "CWE-327": "Broken or Risky Cryptographic Algorithm",
  "CWE-328": "Use of Weak Hash",
  "CWE-330": "Insufficiently Random Values",
  "CWE-352": "Cross-Site Request Forgery",
  "CWE-359": "Exposure of Private Personal Information",
  "CWE-362": "Race Condition",
  "CWE-384": "Session Fixation",
  "CWE-400": "Uncontrolled Resource Consumption",
  "CWE-401": "Memory Leak",
  "CWE-404": "Improper Resource Shutdown or Release",
  "CWE-416": "Use After Free",
  "CWE-434": "Unrestricted Upload of File with Dangerous Type",
  "CWE-476": "NULL Pointer Dereference",
  "CWE-502": "Deserialization of Untrusted Data",
  "CWE-522": "Insufficiently Protected Credentials",
  "CWE-532": "Sensitive Information in Log File",
  "CWE-611": "XML External Entity Reference",
  "CWE-614": "Sensitive Cookie Without Secure Flag",
  "CWE-674": "Uncontrolled Recursion",
  "CWE-703": "Improper Check of Exceptional Conditions",
  "CWE-706": "Incorrectly-Resolved Name or Reference",
  "CWE-732": "Incorrect Permission Assignment",
  "CWE-770": "Resource Allocation Without Limits",
  "CWE-787": "Out-of-bounds Write",
  "CWE-835": "Infinite Loop",
  "CWE-862": "Missing Authorization",
  "CWE-863": "Incorrect Authorization",
  "CWE-915": "Modification of Dynamically-Determined Object Attributes",
  "CWE-916": "Password Hash With Insufficient Computational Effort",
  "CWE-918": "Server-Side Request Forgery",
  "CWE-1004": "Sensitive Cookie Without HttpOnly Flag",
  "CWE-1104": "Unmaintained Third Party Components",
  "CWE-1333": "Inefficient Regular Expression Complexity",
  "CWE-1395": "Error Condition Without Action",
};
export const category = (code: string) => owasp[code]?.[1] ?? code;
export const knowledge =
  "OWASP categories: " +
  Object.entries(owasp)
    .map(([code, [name]]) => code + " " + name)
    .join("; ") +
  ". CWE IDs: " +
  Object.entries(cwes)
    .map(([code, name]) => code + " " + name)
    .join("; ") +
  ".";
