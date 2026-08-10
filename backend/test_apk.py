import sys
import os
import json
import time
from src.apk.apk_scanner import predict_apk

def main():
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    test_dir = os.path.join(root_dir, "testing", "sample_test_files", "apk")
    
    clean_apk = os.path.join(test_dir, "test_clean_app_sample.apk")
    malware_apk = os.path.join(test_dir, "test_malware_sample.apk")
    
    for apk in [clean_apk, malware_apk]:
        if not os.path.exists(apk):
            print(f"Skipping {apk} - file not found.")
            continue
            
        print(f"Testing {os.path.basename(apk)}...")
        start = time.time()
        result = predict_apk(apk)
        end = time.time()
        
        print(f"Extraction & Analysis completed in {end - start:.4f} seconds")
        print(json.dumps(result, indent=2))
        print("-" * 50)

if __name__ == "__main__":
    main()
