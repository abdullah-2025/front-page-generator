"""
Rebuild template script.
Runs extract_images.py to extract logo/assets, then runs create_header_template.py
to generate the clean header-based template.
"""
import subprocess
import sys
import os

def run_script(script_name):
    print(f"Running {script_name}...")
    base_dir = os.path.dirname(os.path.abspath(__file__))
    script_path = os.path.join(base_dir, script_name)
    
    result = subprocess.run([sys.executable, script_path], capture_output=True, text=True)
    if result.returncode == 0:
        print(f"✅ {script_name} completed successfully.")
        if result.stdout.strip():
            print(f"Output:\n{result.stdout.strip()}")
    else:
        print(f"❌ {script_name} failed.")
        if result.stderr.strip():
            print(f"Error:\n{result.stderr.strip()}")
        sys.exit(result.returncode)

def main():
    print("=== REBUILDING TEMPLATE SYSTEM ===")
    # 1. Extract images (logo.jpg) from the sample document
    run_script("extract_images.py")
    
    # 2. Recreate the exact (table-based) template
    run_script("create_exact_template.py")
    
    # 3. Recreate the header-based template (with dynamic subject in footer) last
    # This ensures that template.docx is the clean header-based template
    run_script("create_header_template.py")
    
    print("\n=== TEMPLATES REBUILT SUCCESSFULLY ===")

if __name__ == "__main__":
    main()
