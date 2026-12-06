import { Stack, type StackProps } from 'aws-cdk-lib'
import * as iam from 'aws-cdk-lib/aws-iam'
import type { Construct } from 'constructs'

export interface CiRoleStackProps extends StackProps {
  /** Stacks the role may describe (and deploy, through the CDK bootstrap roles). */
  stacks: string[]
}

// aws-abaschen/strata. GitHub's immutable subject form carries the numeric ids, so a
// renamed or recreated org or repo with the same name cannot assume the role.
const ORG = 'aws-abaschen'
const ORG_ID = '143795778'
const REPO = 'strata'
const REPO_ID = '1440309358'
const ENVIRONMENT = 'aws'

/**
 * Role assumed by GitHub Actions through OIDC to deploy the public site. The repo is
 * public and the account is the organization's management account, so the trust is
 * exact: only jobs in the `aws` environment (deployments from main only), never
 * pull_request, and no wildcards.
 */
export class CiRoleStack extends Stack {
  constructor(scope: Construct, id: string, props: CiRoleStackProps) {
    super(scope, id, props)

    const provider = iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(
      this,
      'GithubOidc',
      `arn:aws:iam::${this.account}:oidc-provider/token.actions.githubusercontent.com`,
    )
    const subjects = [`${ORG}/${REPO}`, `${ORG}@${ORG_ID}/${REPO}@${REPO_ID}`].map(
      (r) => `repo:${r}:environment:${ENVIRONMENT}`,
    )

    const role = new iam.Role(this, 'DeployRole', {
      roleName: `github-actions-${REPO}`,
      assumedBy: new iam.WebIdentityPrincipal(provider.openIdConnectProviderArn, {
        StringEquals: {
          'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
          'token.actions.githubusercontent.com:sub': subjects,
        },
      }),
    })
    role.addToPolicy(
      new iam.PolicyStatement({
        actions: ['sts:AssumeRole'],
        resources: [`arn:aws:iam::${this.account}:role/cdk-hnb659fds-*-${this.account}-*`],
      }),
    )
    role.addToPolicy(
      new iam.PolicyStatement({
        actions: ['cloudformation:DescribeStacks', 'cloudformation:GetTemplate'],
        resources: props.stacks.map((s) => `arn:aws:cloudformation:*:${this.account}:stack/${s}/*`),
      }),
    )
  }
}
