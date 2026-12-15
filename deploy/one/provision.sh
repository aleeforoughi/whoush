#!/usr/bin/env bash
# One-time: the Qooe One machine for qooe.ai/one, per use (owner, 2026-12-14: "Own sleeping machine", like Qooe Design and Qooe Film):
# t3.small, 20 GB gp3, started by Qooe Account when an admin opens /one, stopped by itself when idle (idle.sh). Same network as the
# qooe.ai web server; reachable only from it, on 3798. Idempotent. Run from a Mac with `aws login` done.
# Writes deploy/one/state.json (ids and the private address; nothing secret).
set -euo pipefail
export AWS_REGION=us-east-2
HERE=$(cd "$(dirname "$0")" && pwd)
ACCT=$(aws sts get-caller-identity --query Account --output text)
BUCKET=${QOOE_DEPLOY_BUCKET:-qooe-tunes-deploy-805248}
WEB=${QOOE_WEB_INSTANCE:-i-022e7018c4d421721}
TYPE=${QOOE_ONE_TYPE:-t3.small}      # as Qooe Film; 4 GB swap in setup.sh
DISK=${QOOE_ONE_DISK_GB:-20}
TAG='Key=project,Value=qooe-one'
say() { echo "· $*"; }
read SUBNET SG_WEB VPC < <(aws ec2 describe-instances --instance-ids $WEB --query 'Reservations[0].Instances[0].[SubnetId,SecurityGroups[0].GroupId,VpcId]' --output text)
AMI=$(aws ssm get-parameter --name /aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id --query Parameter.Value --output text)

say "role: Systems Manager, its own deploy files, and its keys in Parameter Store (/qooe/one/*)"
N=qooe-one
TRUST='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
aws iam get-role --role-name $N >/dev/null 2>&1 || aws iam create-role --role-name $N --assume-role-policy-document "$TRUST" --tags $TAG >/dev/null
aws iam attach-role-policy --role-name $N --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
aws iam put-role-policy --role-name $N --policy-name qooe-one --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[
  {\"Effect\":\"Allow\",\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::$BUCKET/one/*\"},
  {\"Effect\":\"Allow\",\"Action\":[\"ssm:GetParameter\",\"ssm:GetParameters\",\"ssm:GetParametersByPath\"],\"Resource\":[\"arn:aws:ssm:us-east-2:$ACCT:parameter/qooe/one\",\"arn:aws:ssm:us-east-2:$ACCT:parameter/qooe/one/*\",\"arn:aws:ssm:us-east-2:$ACCT:parameter/qooe/shared/ARGOLINK_API_KEY\",\"arn:aws:ssm:us-east-2:$ACCT:parameter/qooe/shared/ANTHROPIC_API_KEY\",\"arn:aws:ssm:us-east-2:$ACCT:parameter/qooe/shared/ARK_API_KEY\"]}]}"
aws iam get-instance-profile --instance-profile-name $N >/dev/null 2>&1 || {
  aws iam create-instance-profile --instance-profile-name $N >/dev/null
  aws iam add-role-to-instance-profile --instance-profile-name $N --role-name $N; sleep 10; }

say "network: 3798 from the web server only, nothing else in"
SG=$(aws ec2 describe-security-groups --filters Name=vpc-id,Values=$VPC Name=group-name,Values=qooe-one --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null | grep -v None || \
     aws ec2 create-security-group --vpc-id $VPC --group-name qooe-one --description "Qooe One: app from the qooe.ai web server only" \
       --tag-specifications "ResourceType=security-group,Tags=[{$TAG}]" --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id $SG --protocol tcp --port 3798 --source-group $SG_WEB >/dev/null 2>&1 || true

say "machine"
IID=$(python3 -c "import json;print(json.load(open('$HERE/state.json')).get('instance',''))" 2>/dev/null || true)
if [ -z "$IID" ]; then
  IID=$(aws ec2 run-instances --image-id $AMI --instance-type $TYPE --subnet-id $SUBNET --security-group-ids $SG \
    --iam-instance-profile Name=$N --instance-initiated-shutdown-behavior stop \
    --metadata-options HttpTokens=required,HttpEndpoint=enabled \
    --block-device-mappings "DeviceName=/dev/sda1,Ebs={VolumeSize=$DISK,VolumeType=gp3,Encrypted=true,DeleteOnTermination=true}" \
    --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=qooe-one},{$TAG}]" "ResourceType=volume,Tags=[{$TAG}]" \
    --query 'Instances[0].InstanceId' --output text)
  aws ec2 wait instance-running --instance-ids $IID
fi
IP=$(aws ec2 describe-instances --instance-ids $IID --query 'Reservations[0].Instances[0].PrivateIpAddress' --output text)

say "the web server may start this machine (Qooe Account's wake page)"
aws iam put-role-policy --role-name qooe-tunes-web --policy-name qooe-one-wake --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[
  {\"Effect\":\"Allow\",\"Action\":\"ec2:StartInstances\",\"Resource\":\"arn:aws:ec2:us-east-2:$ACCT:instance/$IID\"},
  {\"Effect\":\"Allow\",\"Action\":\"ec2:DescribeInstances\",\"Resource\":\"*\"}]}"

printf '{\n "instance": "%s",\n "ip": "%s",\n "sg": "%s",\n "bucket": "%s",\n "web": "%s",\n "type": "%s",\n "disk_gb": %s\n}\n' \
  "$IID" "$IP" "$SG" "$BUCKET" "$WEB" "$TYPE" "$DISK" > "$HERE/state.json"
cat "$HERE/state.json"
