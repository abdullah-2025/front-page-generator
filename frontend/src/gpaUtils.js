export const SZABIST_GRADE_SCALE = [
  { grade: 'A+', min: 90, max: 100, points: 4.0 },
  { grade: 'A', min: 85, max: 89, points: 3.75 },
  { grade: 'A-', min: 80, max: 84, points: 3.5 },
  { grade: 'B+', min: 75, max: 79, points: 3.25 },
  { grade: 'B', min: 70, max: 74, points: 3.0 },
  { grade: 'B-', min: 66, max: 69, points: 2.75 },
  { grade: 'C+', min: 63, max: 65, points: 2.5 },
  { grade: 'C', min: 60, max: 62, points: 2.0 },
  { grade: 'C-', min: 55, max: 59, points: 1.5 },
  { grade: 'F', min: 0, max: 54, points: 0.0 }
];

export const SZABIST_GRADES = SZABIST_GRADE_SCALE.map(({ grade }) => grade);

export function getGradeFromMarks(marks) {
  const numericMarks = Number(marks);

  if (!Number.isFinite(numericMarks) || numericMarks < 0 || numericMarks > 100) {
    throw new Error('Percentage must be a number between 0 and 100.');
  }

  const gradeEntry = SZABIST_GRADE_SCALE.find(({ min, max }) => numericMarks >= min && numericMarks <= max);

  return gradeEntry;
}

export function getPointsFromGrade(grade) {
  const normalizedGrade = String(grade || '').trim().toUpperCase();
  const gradeEntry = SZABIST_GRADE_SCALE.find(({ grade: currentGrade }) => currentGrade === normalizedGrade);

  if (!gradeEntry) {
    throw new Error(`Unsupported grade: ${grade}`);
  }

  return gradeEntry;
}

export function calculateSemesterGpa(courses) {
  if (!Array.isArray(courses) || courses.length === 0) {
    throw new Error('Add at least one course to calculate GPA.');
  }

  let totalCredits = 0;
  let totalPoints = 0;

  const breakdown = courses.map((course, index) => {
    const courseName = String(course.name || `Course ${index + 1}`).trim() || `Course ${index + 1}`;
    const credits = Number(course.credits);

    if (!Number.isFinite(credits) || credits <= 0) {
      throw new Error(`Credits for ${courseName} must be greater than 0.`);
    }

    let gradeEntry;
    if (course.mode === 'grade') {
      gradeEntry = getPointsFromGrade(course.grade);
    } else {
      gradeEntry = getGradeFromMarks(course.marks);
    }

    totalCredits += credits;
    totalPoints += credits * gradeEntry.points;

    return {
      name: courseName,
      credits,
      mode: course.mode === 'grade' ? 'grade' : 'marks',
      marks: course.mode === 'grade' ? '' : Number(course.marks),
      grade: gradeEntry.grade,
      gradePoints: gradeEntry.points,
      weightedPoints: Number((credits * gradeEntry.points).toFixed(2))
    };
  });

  const gpa = totalCredits === 0 ? 0 : totalPoints / totalCredits;

  return {
    totalCredits: Number(totalCredits.toFixed(2)),
    totalPoints: Number(totalPoints.toFixed(2)),
    gpa: Number(gpa.toFixed(2)),
    breakdown
  };
}
