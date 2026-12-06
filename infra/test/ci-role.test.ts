import { test } from 'node:test'
import assert from 'node:assert/strict'
import { App } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { CiRoleStack } from '../lib/ci-role-stack.js'

const template = Template.fromStack(
  new CiRoleStack(new App(), 'Ci', { env: { account: '111111111111', region: 'eu-west-1' }, stacks: ['StrataSite'] }),
)

test('only the aws environment of aws-abaschen/strata may assume the deploy role', () => {
  const roles = Object.values(template.findResources('AWS::IAM::Role'))
  assert.equal(roles.length, 1)
  const [statement] = roles[0].Properties.AssumeRolePolicyDocument.Statement
  assert.equal(statement.Condition.StringLike, undefined, 'no wildcard subjects')
  const subjects = statement.Condition.StringEquals['token.actions.githubusercontent.com:sub'] as string[]
  assert.deepEqual(subjects, [
    'repo:aws-abaschen/strata:environment:aws',
    'repo:aws-abaschen@143795778/strata@1440309358:environment:aws',
  ])
  assert.ok(subjects.every((s) => !s.includes('pull_request') && !s.includes('*')))
})
