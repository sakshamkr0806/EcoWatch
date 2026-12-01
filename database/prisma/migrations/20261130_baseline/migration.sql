-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "stationtype" AS ENUM ('AIR', 'WATER', 'BOTH');

-- CreateEnum
CREATE TYPE "statetype" AS ENUM ('STATE', 'UNION_TERRITORY');

-- CreateEnum
CREATE TYPE "stationstatus" AS ENUM ('ACTIVE', 'INACTIVE', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'OPERATOR');

-- CreateEnum
CREATE TYPE "parameterdomain" AS ENUM ('AIR', 'WATER');

-- CreateEnum
CREATE TYPE "alertseverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "alertstatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'SUPPRESSED');

-- CreateEnum
CREATE TYPE "alertRuletype" AS ENUM ('AQI_THRESHOLD', 'POLLUTANT_THRESHOLD', 'WQI_THRESHOLD', 'WATER_PARAMETER_LIMIT', 'SUSPICIOUS_MEASUREMENT', 'STATION_INACTIVE');

-- CreateEnum
CREATE TYPE "indexcategory" AS ENUM ('GOOD', 'MODERATE', 'POOR', 'VERY_POOR', 'SEVERE', 'HEALTH_ALERT');

-- CreateEnum
CREATE TYPE "indextype" AS ENUM ('AQI', 'WQI');

-- CreateEnum
CREATE TYPE "measurementsource" AS ENUM ('MANUAL', 'CSV', 'API', 'SENSOR');

-- CreateEnum
CREATE TYPE "validationstatus" AS ENUM ('ACCEPTED', 'FLAGGED', 'REJECTED');

-- CreateEnum
CREATE TYPE "datastatus" AS ENUM ('SUFFICIENT', 'INSUFFICIENT');

-- CreateEnum
CREATE TYPE "importstatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'PARTIAL');

-- CreateTable
CREATE TABLE "country" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "country_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "State" (
    "id" TEXT NOT NULL,
    "countryid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "type" "statetype" NOT NULL,

    CONSTRAINT "State_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "district" (
    "id" TEXT NOT NULL,
    "stateid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,

    CONSTRAINT "district_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitoringstation" (
    "id" TEXT NOT NULL,
    "districtid" TEXT NOT NULL,
    "stationcode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stationtype" "stationtype" NOT NULL DEFAULT 'AIR',
    "latitude" DECIMAL(65,30) NOT NULL,
    "longitude" DECIMAL(65,30) NOT NULL,
    "locality" TEXT,
    "address" TEXT,
    "postalcode" TEXT,
    "status" "stationstatus" NOT NULL DEFAULT 'ACTIVE',
    "installedat" TIMESTAMP(3),
    "createdat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedat" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monitoringstation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "displayname" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,

    CONSTRAINT "unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parameter" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "domain" "parameterdomain" NOT NULL DEFAULT 'AIR',
    "unitid" TEXT NOT NULL,
    "description" TEXT,
    "isactive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "parameter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT,
    "fullname" TEXT,
    "avatarurl" TEXT,
    "isactive" BOOLEAN NOT NULL DEFAULT true,
    "createdat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedat" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauthaccount" (
    "id" TEXT NOT NULL,
    "userid" TEXT NOT NULL,
    "provider" VARCHAR(32) NOT NULL DEFAULT 'GOOGLE',
    "provideraccountid" TEXT NOT NULL,
    "createdat" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "oauthaccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "name" "UserRole" NOT NULL,
    "description" TEXT,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRoles" (
    "id" TEXT NOT NULL,
    "userid" TEXT NOT NULL,
    "roleid" TEXT NOT NULL,
    "assignedat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedbyuserid" TEXT,

    CONSTRAINT "UserRoles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StationAssignment" (
    "id" TEXT NOT NULL,
    "userid" TEXT NOT NULL,
    "stationid" TEXT NOT NULL,
    "assignedbyuserid" TEXT,
    "assignedat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedat" TIMESTAMP(3),

    CONSTRAINT "StationAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IndexMethodVersion" (
    "id" TEXT NOT NULL,
    "indextype" "indextype" NOT NULL,
    "version" TEXT NOT NULL,
    "methodname" TEXT NOT NULL,
    "description" TEXT,
    "referenceurl" TEXT,
    "isactive" BOOLEAN NOT NULL DEFAULT false,
    "createdat" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IndexMethodVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IndexCategoryThreshold" (
    "id" TEXT NOT NULL,
    "methodversionid" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "minimumvalue" DECIMAL(65,30) NOT NULL,
    "maximumvalue" DECIMAL(65,30),
    "displayorder" INTEGER NOT NULL,

    CONSTRAINT "IndexCategoryThreshold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aqibreakpoint" (
    "id" TEXT NOT NULL,
    "methodversionid" TEXT NOT NULL,
    "parameterid" TEXT NOT NULL,
    "averagingperiod" TEXT NOT NULL,
    "concentrationlow" DECIMAL(65,30) NOT NULL,
    "concentrationhigh" DECIMAL(65,30) NOT NULL,
    "indexlow" INTEGER NOT NULL,
    "indexhigh" INTEGER NOT NULL,

    CONSTRAINT "aqibreakpoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alertRule" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ruletype" "alertRuletype" NOT NULL,
    "parameterid" TEXT,
    "comparisonoperator" TEXT,
    "thresholdvalue" DECIMAL(65,30),
    "severity" "alertseverity" NOT NULL DEFAULT 'HIGH',
    "cooldownminutes" INTEGER NOT NULL DEFAULT 0,
    "isenabled" BOOLEAN NOT NULL DEFAULT true,
    "createdat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alertRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL,
    "ruleid" TEXT,
    "stationid" TEXT NOT NULL,
    "measurementid" TEXT,
    "indexresultid" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "severity" "alertseverity" NOT NULL DEFAULT 'HIGH',
    "status" "alertstatus" NOT NULL DEFAULT 'OPEN',
    "dedupekey" TEXT NOT NULL,
    "createdat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedat" TIMESTAMP(3),
    "resolvedat" TIMESTAMP(3),
    "resolvedbyuserid" TEXT,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actoruserid" TEXT,
    "action" TEXT NOT NULL,
    "entitytype" TEXT NOT NULL,
    "entityid" TEXT,
    "oldvalues" JSONB,
    "newvalues" JSONB,
    "createdat" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "measurement" (
    "id" TEXT NOT NULL,
    "stationid" TEXT NOT NULL,
    "parameterid" TEXT NOT NULL,
    "value" DECIMAL(65,30) NOT NULL,
    "measuredat" TIMESTAMP(3) NOT NULL,
    "source" "measurementsource" NOT NULL DEFAULT 'MANUAL',
    "validationstatus" "validationstatus" NOT NULL DEFAULT 'ACCEPTED',
    "recordedbyuserid" TEXT,
    "batchid" TEXT,
    "sourcerecordid" TEXT,
    "validationnote" TEXT,
    "createdat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "measurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IndexResult" (
    "id" TEXT NOT NULL,
    "stationid" TEXT NOT NULL,
    "methodversionid" TEXT NOT NULL,
    "parameterid" TEXT,
    "value" DECIMAL(65,30),
    "category" TEXT,
    "limitingparameterid" TEXT,
    "datastatus" "datastatus" NOT NULL DEFAULT 'SUFFICIENT',
    "periodstart" TIMESTAMP(3) NOT NULL,
    "periodend" TIMESTAMP(3) NOT NULL,
    "calculatedat" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IndexResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IndexResultMeasurement" (
    "indexresultid" TEXT NOT NULL,
    "measurementid" TEXT NOT NULL,

    CONSTRAINT "IndexResultMeasurement_pkey" PRIMARY KEY ("indexresultid","measurementid")
);

-- CreateTable
CREATE TABLE "MeasurementBatch" (
    "id" TEXT NOT NULL,
    "uploadedbyuserid" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "status" "importstatus" NOT NULL DEFAULT 'PENDING',
    "totalrows" INTEGER NOT NULL DEFAULT 0,
    "acceptedrows" INTEGER NOT NULL DEFAULT 0,
    "rejectedrows" INTEGER NOT NULL DEFAULT 0,
    "createdat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedat" TIMESTAMP(3),

    CONSTRAINT "MeasurementBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WQIParameterConfig" (
    "id" TEXT NOT NULL,
    "methodversionid" TEXT NOT NULL,
    "parameterid" TEXT NOT NULL,
    "standardvalue" DECIMAL(65,30) NOT NULL,
    "idealvalue" DECIMAL(65,30) NOT NULL,
    "weight" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "WQIParameterConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WQIParameterConfigResult" (
    "configid" TEXT NOT NULL,
    "indexresultid" TEXT NOT NULL,

    CONSTRAINT "WQIParameterConfigResult_pkey" PRIMARY KEY ("configid","indexresultid")
);

-- CreateTable
CREATE TABLE "_alert_acknowledgedByUser" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_alert_acknowledgedByUser_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "country_name_key" ON "country"("name");

-- CreateIndex
CREATE UNIQUE INDEX "State_name_key" ON "State"("name");

-- CreateIndex
CREATE UNIQUE INDEX "State_code_key" ON "State"("code");

-- CreateIndex
CREATE UNIQUE INDEX "district_name_key" ON "district"("name");

-- CreateIndex
CREATE UNIQUE INDEX "monitoringstation_stationcode_key" ON "monitoringstation"("stationcode");

-- CreateIndex
CREATE UNIQUE INDEX "unit_code_key" ON "unit"("code");

-- CreateIndex
CREATE UNIQUE INDEX "parameter_code_key" ON "parameter"("code");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "oauthaccount_provider_provideraccountid_key" ON "oauthaccount"("provider", "provideraccountid");

-- CreateIndex
CREATE UNIQUE INDEX "UserRoles_userid_roleid_key" ON "UserRoles"("userid", "roleid");

-- CreateIndex
CREATE UNIQUE INDEX "alertRule_code_key" ON "alertRule"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Alert_dedupekey_key" ON "Alert"("dedupekey");

-- CreateIndex
CREATE INDEX "_alert_acknowledgedByUser_B_index" ON "_alert_acknowledgedByUser"("B");

-- AddForeignKey
ALTER TABLE "State" ADD CONSTRAINT "State_countryid_fkey" FOREIGN KEY ("countryid") REFERENCES "country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "district" ADD CONSTRAINT "district_stateid_fkey" FOREIGN KEY ("stateid") REFERENCES "State"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitoringstation" ADD CONSTRAINT "monitoringstation_districtid_fkey" FOREIGN KEY ("districtid") REFERENCES "district"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parameter" ADD CONSTRAINT "parameter_unitid_fkey" FOREIGN KEY ("unitid") REFERENCES "unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauthaccount" ADD CONSTRAINT "oauthaccount_userid_fkey" FOREIGN KEY ("userid") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRoles" ADD CONSTRAINT "UserRoles_userid_fkey" FOREIGN KEY ("userid") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRoles" ADD CONSTRAINT "UserRoles_roleid_fkey" FOREIGN KEY ("roleid") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRoles" ADD CONSTRAINT "UserRoles_assignedbyuserid_fkey" FOREIGN KEY ("assignedbyuserid") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StationAssignment" ADD CONSTRAINT "StationAssignment_stationid_fkey" FOREIGN KEY ("stationid") REFERENCES "monitoringstation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StationAssignment" ADD CONSTRAINT "StationAssignment_userid_fkey" FOREIGN KEY ("userid") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StationAssignment" ADD CONSTRAINT "StationAssignment_assignedbyuserid_fkey" FOREIGN KEY ("assignedbyuserid") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndexCategoryThreshold" ADD CONSTRAINT "IndexCategoryThreshold_methodversionid_fkey" FOREIGN KEY ("methodversionid") REFERENCES "IndexMethodVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aqibreakpoint" ADD CONSTRAINT "aqibreakpoint_methodversionid_fkey" FOREIGN KEY ("methodversionid") REFERENCES "IndexMethodVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aqibreakpoint" ADD CONSTRAINT "aqibreakpoint_parameterid_fkey" FOREIGN KEY ("parameterid") REFERENCES "parameter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alertRule" ADD CONSTRAINT "alertRule_parameterid_fkey" FOREIGN KEY ("parameterid") REFERENCES "parameter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_stationid_fkey" FOREIGN KEY ("stationid") REFERENCES "monitoringstation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_ruleid_fkey" FOREIGN KEY ("ruleid") REFERENCES "alertRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_measurementid_fkey" FOREIGN KEY ("measurementid") REFERENCES "measurement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_indexresultid_fkey" FOREIGN KEY ("indexresultid") REFERENCES "IndexResult"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_resolvedbyuserid_fkey" FOREIGN KEY ("resolvedbyuserid") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actoruserid_fkey" FOREIGN KEY ("actoruserid") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measurement" ADD CONSTRAINT "measurement_stationid_fkey" FOREIGN KEY ("stationid") REFERENCES "monitoringstation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measurement" ADD CONSTRAINT "measurement_parameterid_fkey" FOREIGN KEY ("parameterid") REFERENCES "parameter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measurement" ADD CONSTRAINT "measurement_recordedbyuserid_fkey" FOREIGN KEY ("recordedbyuserid") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measurement" ADD CONSTRAINT "measurement_batchid_fkey" FOREIGN KEY ("batchid") REFERENCES "MeasurementBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndexResult" ADD CONSTRAINT "IndexResult_stationid_fkey" FOREIGN KEY ("stationid") REFERENCES "monitoringstation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndexResult" ADD CONSTRAINT "IndexResult_methodversionid_fkey" FOREIGN KEY ("methodversionid") REFERENCES "IndexMethodVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndexResult" ADD CONSTRAINT "IndexResult_limitingparameterid_fkey" FOREIGN KEY ("limitingparameterid") REFERENCES "parameter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndexResultMeasurement" ADD CONSTRAINT "IndexResultMeasurement_indexresultid_fkey" FOREIGN KEY ("indexresultid") REFERENCES "IndexResult"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndexResultMeasurement" ADD CONSTRAINT "IndexResultMeasurement_measurementid_fkey" FOREIGN KEY ("measurementid") REFERENCES "measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeasurementBatch" ADD CONSTRAINT "MeasurementBatch_uploadedbyuserid_fkey" FOREIGN KEY ("uploadedbyuserid") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WQIParameterConfig" ADD CONSTRAINT "WQIParameterConfig_methodversionid_fkey" FOREIGN KEY ("methodversionid") REFERENCES "IndexMethodVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WQIParameterConfig" ADD CONSTRAINT "WQIParameterConfig_parameterid_fkey" FOREIGN KEY ("parameterid") REFERENCES "parameter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WQIParameterConfigResult" ADD CONSTRAINT "WQIParameterConfigResult_configid_fkey" FOREIGN KEY ("configid") REFERENCES "WQIParameterConfig"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WQIParameterConfigResult" ADD CONSTRAINT "WQIParameterConfigResult_indexresultid_fkey" FOREIGN KEY ("indexresultid") REFERENCES "IndexResult"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_alert_acknowledgedByUser" ADD CONSTRAINT "_alert_acknowledgedByUser_A_fkey" FOREIGN KEY ("A") REFERENCES "Alert"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_alert_acknowledgedByUser" ADD CONSTRAINT "_alert_acknowledgedByUser_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
