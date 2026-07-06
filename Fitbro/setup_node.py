import os
import sys
import urllib.request
import zipfile

# Reconfigure stdout to use UTF-8
if sys.stdout.encoding != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')

NODE_ZIP_URL = "https://nodejs.org/dist/v20.11.1/node-v20.11.1-win-x64.zip"
ZIP_FILE_PATH = "node_portable.zip"
EXTRACT_DIR = "node-portable"

def download_file(url, dest):
    print(f"Downloading Node.js portable zip from {url}...")
    urllib.request.urlretrieve(url, dest)
    print("Download completed.")

def extract_zip(zip_path, extract_to):
    print(f"Extracting zip to {extract_to}...")
    with zipfile.ZipFile(zip_path, 'r') as zip_ref:
        zip_ref.extractall(extract_to)
    print("Extraction completed.")

def main():
    try:
        if not os.path.exists(ZIP_FILE_PATH):
            download_file(NODE_ZIP_URL, ZIP_FILE_PATH)
        else:
            print("Zip file already exists, skipping download.")
            
        if not os.path.exists(EXTRACT_DIR):
            extract_zip(ZIP_FILE_PATH, EXTRACT_DIR)
        else:
            print("Extract directory already exists, skipping extraction.")
            
        # Verify node.exe path
        node_exe = os.path.abspath(os.path.join(EXTRACT_DIR, "node-v20.11.1-win-x64", "node.exe"))
        if os.path.exists(node_exe):
            print(f"SUCCESS: node.exe verified at {node_exe}")
        else:
            print(f"ERROR: node.exe not found at {node_exe}")
            
    except Exception as e:
        print(f"Error during Node setup: {e}")

if __name__ == "__main__":
    main()
