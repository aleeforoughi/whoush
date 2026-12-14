"""The Systems Manager commands that install one Qooe One build on its machine (JSON for send-command)."""
import json
import sys

bucket, key = sys.argv[1:3]
D = "/srv/qooe-one"
print(json.dumps({"commands": [
    "set -e",
    # a fresh machine has no AWS CLI yet, and the bundle comes from S3
    "command -v aws >/dev/null || { export DEBIAN_FRONTEND=noninteractive; apt-get update -y >/dev/null && apt-get install -y unzip curl >/dev/null "
    "&& curl -fsSL https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m).zip -o /tmp/awscli.zip && unzip -q -o /tmp/awscli.zip -d /tmp "
    "&& /tmp/aws/install --update; }",
    f"aws s3 cp s3://{bucket}/{key} /tmp/qooe-one.tgz --region us-east-2 --only-show-errors",
    f"mkdir -p {D}/new && tar --no-same-owner -xzf /tmp/qooe-one.tgz -C {D}/new && rm -f /tmp/qooe-one.tgz",
    # the running build becomes app.old / web.old (one step back); the new one takes its place; data stays in {D}/data
    f"cd {D} && for x in app web; do rm -rf $x.old; if [ -d $x ]; then mv $x $x.old; fi; mv new/$x $x; done; rmdir new",
    f"bash {D}/app/deploy/one/setup.sh > /var/log/qooe-one-setup.log 2>&1; echo setup exit $?; tail -6 /var/log/qooe-one-setup.log",
]}))
