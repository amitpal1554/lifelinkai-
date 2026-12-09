import json
import fitz  # PyMuPDF
import re
import sys

if len(sys.argv) != 2:
    print("Usage: python scrap.py <pdf_path>")
    sys.exit(1)

# Path to the PDF file
pdf_path = sys.argv[1]

try:
    # Open the PDF file
    pdf_document = fitz.open(pdf_path)
    text = "\n".join(page.get_text() for page in pdf_document)
except Exception as e:
    print(f"Error opening or reading PDF: {e}")
    sys.exit(1)

# Function to extract values using regular expressions with error handling
def extract_value(pattern, text, default=None):
    try:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            return match.group(1)
        return default
    except Exception as e:
        print(f"Error extracting value with pattern '{pattern}': {e}")
        return default

# Extract values with error handling
results = {}
try:
    number = r'([-+]?\d*\.?\d+)'
    results['Age'] = extract_value(r'\bAge\s*:\s*' + number, text)
    results['Sex'] = extract_value(r'\bSex\s*:\s*(Male|Female|M|F|[01])', text)
    results['Chest pain type'] = extract_value(r'Chest pain type\s*:\s*' + number, text)
    results['Resting blood pressure'] = extract_value(r'Resting blood pressure\s*:\s*' + number, text)
    results['Serum cholesterol in mg/dl'] = extract_value(r'Serum cholesterol in mg/dl\s*:\s*' + number, text)
    results['Fasting blood sugar > 120 mg/dl'] = extract_value(
        r'Fasting blood sugar > 120 mg/dl\s*:\s*(Yes|No|Positive|Negative|[01])',
        text,
    )
    results['Resting Electrocardiographic Results'] = extract_value(r'Resting Electrocardiographic Results\s*:\s*' + number, text)
    results['Maximum Heart Rate Achieved'] = extract_value(r'Maximum Heart Rate Achieved\s*:\s*' + number, text)
    results['Exercise Induced Angina'] = extract_value(r'Exercise Induced Angina\s*:\s*' + number, text)
    results['Old peak'] = extract_value(r'Old peak\s*:\s*' + number, text)
    results['Slope of the peak exercise ST Segment'] = extract_value(r'Slope of the peak exercise ST Segment\s*:\s*' + number, text)
    results['Number of major vessels (0-3) colored by fluoroscopy'] = extract_value(r'Number of major vessels \(0-3\) colored by fluoroscopy\s*:\s*' + number, text)
    results['Thal (Thallium Stress Test Result)'] = extract_value(r'Thal \(Thallium Stress Test Result\)\s*:\s*' + number, text)
except Exception as e:
    print(f"Error extracting results: {e}")
    sys.exit(1)

# Mapping Sex to a numeric value if needed (e.g., Male=1, Female=0)
sex = results['Sex']
if isinstance(sex, str):
    results['Sex'] = {'male': '1', 'female': '0', 'm': '1', 'f': '0'}.get(
        sex.lower(), sex
    )

# Print the extracted results
print(json.dumps(results))
