-- CreateTable
CREATE TABLE "PublicCourseImport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "term" TEXT NOT NULL,
    "termLabel" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "verifiedAt" DATETIME NOT NULL,
    "sourceHash" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "sourceRowCount" INTEGER NOT NULL,
    "courseCount" INTEGER NOT NULL,
    "meetingCount" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PublicCourse" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "importId" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "subjectCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "classGroup" TEXT NOT NULL,
    "className" TEXT NOT NULL,
    "teachers" TEXT NOT NULL,
    "credits" REAL,
    "courseType" TEXT NOT NULL,
    "publishedCount" INTEGER,
    "weeksText" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "scheduleCount" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PublicCourse_importId_fkey" FOREIGN KEY ("importId") REFERENCES "PublicCourseImport" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PublicCourseMeeting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseId" TEXT NOT NULL,
    "weekday" INTEGER,
    "periodLabel" TEXT NOT NULL,
    "timeText" TEXT NOT NULL,
    "periodsJson" TEXT NOT NULL,
    "room" TEXT NOT NULL,
    "roomName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PublicCourseMeeting_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "PublicCourse" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PublicCourseImport_term_verifiedAt_idx" ON "PublicCourseImport"("term", "verifiedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PublicCourseImport_term_contentHash_key" ON "PublicCourseImport"("term", "contentHash");

-- CreateIndex
CREATE INDEX "PublicCourse_importId_department_idx" ON "PublicCourse"("importId", "department");

-- CreateIndex
CREATE UNIQUE INDEX "PublicCourse_importId_sourceKey_key" ON "PublicCourse"("importId", "sourceKey");

-- CreateIndex
CREATE UNIQUE INDEX "PublicCourse_importId_code_key" ON "PublicCourse"("importId", "code");

-- CreateIndex
CREATE INDEX "PublicCourseMeeting_courseId_weekday_idx" ON "PublicCourseMeeting"("courseId", "weekday");
