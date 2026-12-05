#!/usr/bin/env bash
# Creates the image storage on AWS in one go. Run it in AWS CloudShell (the >_ icon in the console's top bar),
# signed in as your admin user, with the region set to Mumbai (ap-south-1).
#
#   BUCKET=kaziranga-images-<something-unique> bash aws-s3-setup.sh
#
# What it creates (all tiny / free-tier friendly):
#   1. a PRIVATE S3 bucket        (nobody can read it directly)
#   2. a CloudFront distribution  (the only thing allowed to read the bucket; free allowance 1 TB/month)
#   3. an IAM user "kaziranga-uploader" that may ONLY put files under products/ in that bucket
# At the end it prints the values for /etc/kaziranga/api.env. Copy them straight into the server file;
# the secret key is shown once and cannot be retrieved later.
#
# Not run against a live account by the author: read it once before running. Each step is
# idempotent-ish, but if one fails, fix the cause and re-run; "already exists" messages are fine.
set -euo pipefail

BUCKET="${BUCKET:?Set BUCKET=<globally-unique-name>}"
REGION="${REGION:-ap-south-1}"
IAM_USER="${IAM_USER:-kaziranga-uploader}"
ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"

echo "==> 1/4 Private bucket $BUCKET in $REGION"
aws s3api create-bucket --bucket "$BUCKET" --region "$REGION" \
  --create-bucket-configuration "LocationConstraint=$REGION" || echo "(bucket exists, continuing)"
aws s3api put-public-access-block --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

echo "==> 2/4 CloudFront distribution in front of the bucket"
OAC_ID="$(aws cloudfront create-origin-access-control --origin-access-control-config \
  "Name=${BUCKET}-oac,Description=kaziranga images,SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3" \
  --query 'OriginAccessControl.Id' --output text)"

cat > /tmp/cf-dist.json <<EOF
{
  "CallerReference": "kaziranga-$(date +%s)",
  "Comment": "Kaziranga product images",
  "Enabled": true,
  "HttpVersion": "http2and3",
  "Origins": {
    "Quantity": 1,
    "Items": [{
      "Id": "images-s3",
      "DomainName": "${BUCKET}.s3.${REGION}.amazonaws.com",
      "OriginAccessControlId": "${OAC_ID}",
      "S3OriginConfig": { "OriginAccessIdentity": "" }
    }]
  },
  "DefaultCacheBehavior": {
    "TargetOriginId": "images-s3",
    "ViewerProtocolPolicy": "redirect-to-https",
    "Compress": true,
    "AllowedMethods": { "Quantity": 2, "Items": ["GET", "HEAD"] },
    "CachePolicyId": "658327ea-f89d-4fab-a63d-7e88639e58f6"
  }
}
EOF
read -r DIST_ID DIST_DOMAIN < <(aws cloudfront create-distribution --distribution-config file:///tmp/cf-dist.json \
  --query 'Distribution.[Id,DomainName]' --output text)

echo "==> 3/4 Let ONLY that distribution read the bucket"
cat > /tmp/bucket-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowCloudFrontRead",
    "Effect": "Allow",
    "Principal": { "Service": "cloudfront.amazonaws.com" },
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::${BUCKET}/*",
    "Condition": { "StringEquals": { "AWS:SourceArn": "arn:aws:cloudfront::${ACCOUNT_ID}:distribution/${DIST_ID}" } }
  }]
}
EOF
aws s3api put-bucket-policy --bucket "$BUCKET" --policy file:///tmp/bucket-policy.json

echo "==> 4/4 Upload-only IAM user $IAM_USER"
aws iam create-user --user-name "$IAM_USER" >/dev/null || echo "(user exists, continuing)"
cat > /tmp/uploader-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:PutObject"],
    "Resource": "arn:aws:s3:::${BUCKET}/products/*"
  }]
}
EOF
aws iam put-user-policy --user-name "$IAM_USER" --policy-name put-product-images --policy-document file:///tmp/uploader-policy.json
read -r KEY_ID KEY_SECRET < <(aws iam create-access-key --user-name "$IAM_USER" \
  --query 'AccessKey.[AccessKeyId,SecretAccessKey]' --output text)

cat <<EOF

════════════════════════════════════════════════════════════════
Done. Put these in /etc/kaziranga/api.env on the server:

STORAGE_DRIVER=s3
S3_BUCKET=${BUCKET}
S3_REGION=${REGION}
S3_PUBLIC_BASE_URL=https://${DIST_DOMAIN}
AWS_ACCESS_KEY_ID=${KEY_ID}
AWS_SECRET_ACCESS_KEY=${KEY_SECRET}

The distribution takes ~5 minutes to finish deploying (status "Deployed" in the CloudFront console).
Then close CloudShell. The secret above will not be shown again.
════════════════════════════════════════════════════════════════
EOF
rm -f /tmp/cf-dist.json /tmp/bucket-policy.json /tmp/uploader-policy.json
