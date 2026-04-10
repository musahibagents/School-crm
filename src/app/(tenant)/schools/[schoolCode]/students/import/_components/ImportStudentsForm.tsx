"use client";

import { useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FileSpreadsheet, Download } from "lucide-react";

interface Props {
  schoolCode: string;
}

export default function ImportStudentsForm({ schoolCode }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
  }

  function downloadTemplate() {
    const headers = "name,dateOfBirth,gender,admissionNumber,classId,sectionId,rollNumber,guardianName,guardianPhone,guardianEmail,bloodGroup,address,city,pincode";
    const sample = "Ravi Verma,2012-08-15,MALE,2024/001,,,1,Ramesh Verma,9876543210,,A_POS,123 Main St,Mumbai,400001";
    const csv = headers + "\n" + sample;
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "student_import_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upload File</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Drop zone */}
          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-12 text-center cursor-pointer hover:border-primary/50 transition-colors"
          >
            <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm font-medium text-foreground">
              Click to upload or drag and drop
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Supports .csv and .xlsx files
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {file && (
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium text-foreground">{file.name}</span>
              <span className="text-xs text-muted-foreground">
                ({(file.size / 1024).toFixed(1)} KB)
              </span>
            </div>
          )}

          {/* Preview area placeholder */}
          {file && (
            <div className="border rounded-lg p-8 text-center text-sm text-muted-foreground">
              Preview will appear here after processing
            </div>
          )}
        </CardContent>
      </Card>

      {/* Instructions & Template */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <ul className="list-disc pl-5 space-y-1">
            <li>Download the template to see the expected column format</li>
            <li>Required columns: name, dateOfBirth, admissionNumber, guardianPhone</li>
            <li>Gender values: MALE, FEMALE, OTHER</li>
            <li>Date format: YYYY-MM-DD</li>
            <li>Blood group values: A_POS, A_NEG, B_POS, B_NEG, AB_POS, AB_NEG, O_POS, O_NEG</li>
          </ul>
          <Button variant="outline" size="sm" onClick={downloadTemplate}>
            <Download className="h-4 w-4 mr-2" />
            Download Template
          </Button>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-4">
        <Button variant="outline" className="flex-1" asChild>
          <a href={`/schools/${schoolCode}/students`}>Cancel</a>
        </Button>
        <Button className="flex-1" disabled={!file}>
          Start Import
        </Button>
      </div>
    </div>
  );
}
