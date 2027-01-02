#!/bin/sh

# Validate a pull request description against the shared geo-gaussian rules.
#
# Usage: pull-request-description.sh
#
# Reads pull request metadata from the environment. The repository ticket key
# is optional and is read from project.yaml in GITHUB_WORKSPACE or the current
# directory. A title may use any ticket key; local shorthand references are
# accepted when the title key matches the repository key or no valid key exists.

set -eu

usage() {
	cat <<'EOF'
usage: pull-request-description.sh

Environment:
  PR_BODY      pull request description from the template
  PR_TITLE     pull request title
  PR_AUTHOR    pull request author login
  PR_IS_DRAFT  true when the pull request is a draft
  PR_ACTION    pull request event action

Validates the ticket-prefixed title, Summary, Testing tick boxes, captured
evidence declaration or section, optional Impact and References sections,
Task and Requirements lines, ticket reference and opened draft state.
Dependabot-authored pull requests are exempt.
EOF
}

case "${1:-}" in
-h | --help)
	usage
	exit 0
	;;
"")
	;;
*)
	usage >&2
	exit 2
	;;
esac

case "${PR_AUTHOR:-}" in
dependabot | 'dependabot[bot]' | app/dependabot)
	printf 'pull-request-description: Dependabot pull request exempt\n'
	exit 0
	;;
esac

repo_root=${GITHUB_WORKSPACE:-.}
project_file="$repo_root/project.yaml"
local_ticket_key=""
if [ -f "$project_file" ]; then
	raw_key=$(awk '$1 == "ticket-key:" { print $2; exit }' "$project_file")
	case "$raw_key" in
	[A-Z]*) ;;
	*) raw_key="" ;;
	esac
	case "$raw_key" in
	*[!A-Z0-9]*) raw_key="" ;;
	esac
	if [ -n "$raw_key" ]; then
		key_length=${#raw_key}
		if [ "$key_length" -lt 2 ] || [ "$key_length" -gt 6 ]; then
			raw_key=""
		fi
	fi
	local_ticket_key=$raw_key
fi

tmp=$(mktemp -d "${TMPDIR:-/tmp}/geo-pr-description.XXXXXX")
trap 'rm -rf "$tmp"' EXIT INT TERM
: >"$tmp/raw-body"
: >"$tmp/body"
: >"$tmp/summary"
: >"$tmp/testing"
: >"$tmp/evidence"
: >"$tmp/impact"
: >"$tmp/references"
printf '%s\n' "${PR_BODY:-}" | tr -d '\r' >"$tmp/raw-body"

findings=0
fail() {
	printf 'FAIL  %s\n' "$1" >&2
	findings=$((findings + 1))
}

title_key=""
title_number=""
title_id=""
title_ok=0
parse_title() {
	title=${1:-}
	case "$title" in
	*": "*) ;;
	*) return 1 ;;
	esac
	title_left=${title%%: *}
	title_phrase=${title#*: }
	case "$title_phrase" in
	*[![:space:]]*) ;;
	*) return 1 ;;
	esac
	case "$title_left" in
	*-*) ;;
	*) return 1 ;;
	esac
	key=${title_left%%-*}
	number=${title_left#*-}
	case "$key" in
	[A-Z]*) ;;
	*) return 1 ;;
	esac
	case "$key" in
	*[!A-Z0-9]*) return 1 ;;
	esac
	key_length=${#key}
	if [ "$key_length" -lt 2 ] || [ "$key_length" -gt 6 ]; then
		return 1
	fi
	case "$number" in
	'' | *[!0-9]*) return 1 ;;
	esac
	if [ "${#number}" -lt 3 ]; then
		return 1
	fi
	case "$number" in
	0*)
		if [ "${#number}" -ne 3 ] || [ "$number" = "000" ]; then
			return 1
		fi
		;;
	esac
	title_key=$key
	title_id="${key}-${number}"
	unpadded=$number
	while :; do
		case "$unpadded" in
		0?*) unpadded=${unpadded#0} ;;
		*) break ;;
		esac
	done
	title_number=$unpadded
	return 0
}

if parse_title "${PR_TITLE:-}"; then
	title_ok=1
else
	title_key=""
	title_number=""
	title_id=""
	fail "pull request title must start with '<TICKET-KEY>-<NNN>: <phrase>'"
fi

summary_seen=0
testing_seen=0
evidence_seen=0
evidence_none=0
impact_seen=0
references_seen=0
in_comment=0
section=""
task_count=0
task_value=""
req_count=0
req_value=""

while IFS= read -r line || [ -n "${line:-}" ]; do
	case "$line" in
	*"<!--"*)
		if [ "$in_comment" -eq 0 ]; then
			case "$line" in
			*"-->"*) continue ;;
			esac
			in_comment=1
			continue
		fi
		;;
	esac
	if [ "$in_comment" -eq 1 ]; then
		case "$line" in
		*"-->"*) in_comment=0 ;;
		esac
		continue
	fi

	printf '%s\n' "$line" >>"$tmp/body"

	case "$line" in
	"Task: "*)
		task_count=$((task_count + 1))
		task_value=${line#Task: }
		;;
	"Requirements: "*)
		req_count=$((req_count + 1))
		req_value=${line#Requirements: }
		;;
	esac

	case "$line" in
	"## 📝 Summary")
		summary_seen=1
		section="summary"
		continue
		;;
	"## 🧪 Testing")
		testing_seen=1
		section="testing"
		continue
		;;
	"## 🖼️ Captured evidence")
		evidence_seen=1
		section="evidence"
		continue
		;;
	"## 📋 Impact and Documentation")
		impact_seen=1
		section="impact"
		continue
		;;
	"## 🔗 References")
		references_seen=1
		section="references"
		continue
		;;
	"## "*)
		section="other"
		continue
		;;
	esac

	case "$line" in
	*[![:space:]]*) ;;
	*) continue ;;
	esac

	if printf '%s\n' "$line" | grep -E -q '^Captured evidence: none \([^()]+\)[[:space:]]*$'; then
		evidence_none=1
		continue
	fi

	case "$section" in
	summary)
		case "$line" in
		"Task: "* | "Requirements: "*) ;;
		*)
			if ! printf '%s\n' "$line" | grep -i -E -q \
				'^(closes?|closed|fixes?|fixed|resolves?|resolved|refs?|references|part of)[[:space:]]'; then
				printf '%s\n' "$line" >>"$tmp/summary"
			fi
			;;
		esac
		;;
	testing) printf '%s\n' "$line" >>"$tmp/testing" ;;
	evidence) printf '%s\n' "$line" >>"$tmp/evidence" ;;
	impact) printf '%s\n' "$line" >>"$tmp/impact" ;;
	references) printf '%s\n' "$line" >>"$tmp/references" ;;
	esac
done <"$tmp/raw-body"

[ "$summary_seen" -eq 1 ] || fail "missing heading '## 📝 Summary'"
[ "$testing_seen" -eq 1 ] || fail "missing heading '## 🧪 Testing'"

if [ "$summary_seen" -eq 1 ]; then
	if [ ! -s "$tmp/summary" ]; then
		fail "Summary must not be empty"
	else
		summary_chars=$(tr -d '\n' <"$tmp/summary" | wc -m | tr -d ' ')
		if [ "$summary_chars" -gt 600 ]; then
			fail "Summary must be 600 characters or fewer (found $summary_chars)"
		fi
		summary_bullets=$(grep -c -E '^[-*][[:space:]]' "$tmp/summary" 2>/dev/null || true)
		[ -n "$summary_bullets" ] || summary_bullets=0
		if [ "$summary_bullets" -gt 3 ]; then
			fail "Summary must contain at most three bullets (found $summary_bullets)"
		fi
	fi
fi

if [ "$impact_seen" -eq 1 ] && [ ! -s "$tmp/impact" ]; then
	fail "Impact and Documentation must not be empty"
fi

if [ "$references_seen" -eq 1 ] && [ ! -s "$tmp/references" ]; then
	fail "References must not be empty"
fi

if [ "$evidence_seen" -eq 1 ]; then
	if [ ! -s "$tmp/evidence" ] && [ "$evidence_none" -eq 0 ]; then
		fail "Captured evidence must not be empty; provide content or 'Captured evidence: none (reason)'"
	fi
elif [ "$evidence_none" -eq 0 ]; then
	fail "provide '## 🖼️ Captured evidence' content or 'Captured evidence: none (reason)'"
fi

if [ "$title_ok" -eq 1 ]; then
	keyword_pattern='(^|[^A-Za-z])(closes?|closed|fixes?|fixed|resolves?|resolved|refs?|references|part of)[[:space:]]+'
	reference_matched=0
	if grep -i -E -q "${keyword_pattern}${title_id}([^0-9A-Za-z-]|$)" "$tmp/body"; then
		reference_matched=1
	fi
	if [ "$reference_matched" -eq 0 ] && { [ -z "$local_ticket_key" ] || [ "$title_key" = "$local_ticket_key" ]; }; then
		if grep -i -E -q "${keyword_pattern}#${title_number}([^0-9]|$)" "$tmp/body"; then
			reference_matched=1
		fi
	fi
	if [ "$reference_matched" -eq 0 ]; then
		if grep -i -E -q \
			"${keyword_pattern}[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+#${title_number}([^0-9]|$)" "$tmp/body"; then
			reference_matched=1
		fi
	fi
	if [ "$reference_matched" -eq 0 ]; then
		if grep -i -E -q \
			"${keyword_pattern}https?://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/(issues|pull)/${title_number}([^0-9]|$)" \
			"$tmp/body"; then
			reference_matched=1
		fi
	fi
	if [ "$reference_matched" -eq 0 ]; then
		if [ -n "$local_ticket_key" ] && [ "$title_key" = "$local_ticket_key" ]; then
			fail "body must reference $title_id with Closes, Refs or Part of (for example 'Closes #${title_number}')"
		else
			fail "body must reference $title_id with Closes, Refs or Part of (for example 'Refs owner/repo#${title_number}')"
		fi
	fi
fi

if [ "$task_count" -ne 1 ]; then
	fail "body must contain exactly one 'Task: TNNN' or 'Task: none (reason)' line (found $task_count)"
elif ! printf '%s\n' "$task_value" | grep -E -q '^(T[0-9]+|none \([^()]+\))[[:space:]]*$'; then
	fail "Task line must be TNNN or none (reason)"
fi

if [ "$req_count" -ne 1 ]; then
	fail "body must contain exactly one 'Requirements: ...' line (found $req_count)"
elif ! printf '%s\n' "$req_value" | grep -E -q \
	'^(none( \([^()]+\))?|(FR|US|OD|SC)-?[0-9]+(, (FR|US|OD|SC)-?[0-9]+)*)[[:space:]]*$'; then
	fail "Requirements line must list FR/US/OD/SC IDs or none (reason)"
fi

testing_items=0
testing_unchecked=0
if [ "$testing_seen" -eq 1 ]; then
	while IFS= read -r line || [ -n "${line:-}" ]; do
		case "$line" in
		"- [ ] "*)
			testing_items=$((testing_items + 1))
			testing_unchecked=$((testing_unchecked + 1))
			case "${line#"- [ ] "}" in
			*[![:space:]]*) : ;;
			*) fail "Testing tick box must describe a check: $line" ;;
			esac
			;;
		"- [x] "*)
			testing_items=$((testing_items + 1))
			case "${line#"- [x] "}" in
			*[![:space:]]*) : ;;
			*) fail "Testing tick box must describe a check: $line" ;;
			esac
			;;
		"- [X] "*)
			testing_items=$((testing_items + 1))
			case "${line#"- [X] "}" in
			*[![:space:]]*) : ;;
			*) fail "Testing tick box must describe a check: $line" ;;
			esac
			;;
		*)
			fail "Testing items must be tick boxes: $line"
			;;
		esac
	done <"$tmp/testing"
	if [ "$testing_items" -eq 0 ]; then
		fail "Testing must contain at least one tick box item"
	fi
fi

if [ "${PR_ACTION:-}" = "opened" ] && [ "${PR_IS_DRAFT:-}" != "true" ]; then
	fail "pull requests must be opened as drafts and marked ready after checks and audit"
fi

if [ "$testing_unchecked" -gt 0 ]; then
	fail "all Testing tick boxes must be ticked"
fi

if [ "$findings" -eq 0 ]; then
	printf 'PASS: pull request description meets the template rules\n'
	exit 0
fi
printf 'FAIL: %d pull request description finding(s).\n' "$findings" >&2
exit 1
