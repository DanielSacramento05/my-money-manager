from flask import Blueprint, request, jsonify
from models import db, CategoryRule

bp = Blueprint("category_rules", __name__, url_prefix="/api/category-rules")

VALID_TARGETS = {"expense", "bill", "credit", "salary", "extra", "ignore"}


def _normalize(s: str) -> str:
    return (s or "").strip().lower()


@bp.route("", methods=["GET"])
def list_all():
    return jsonify([r.to_dict() for r in CategoryRule.query.all()])


@bp.route("", methods=["POST"])
def upsert():
    data = request.get_json()
    pattern = _normalize(data["pattern"])
    category = data["category"]
    is_manual = bool(data.get("isManual", False))
    target_type = data.get("targetType") or "expense"
    if target_type not in VALID_TARGETS:
        target_type = "expense"
    target_id = data.get("targetId")
    if not pattern:
        return jsonify({"error": "empty pattern"}), 400
    existing = CategoryRule.query.filter_by(pattern=pattern).first()
    if existing:
        # Manual rules win; auto-learned can be upgraded
        if is_manual or not existing.is_manual:
            existing.category = category
            existing.target_type = target_type
            existing.target_id = target_id
            if is_manual:
                existing.is_manual = True
        db.session.commit()
        return jsonify(existing.to_dict())
    rule = CategoryRule(
        pattern=pattern,
        category=category,
        is_manual=is_manual,
        target_type=target_type,
        target_id=target_id,
    )
    db.session.add(rule)
    db.session.commit()
    return jsonify(rule.to_dict()), 201


@bp.route("/<rule_id>", methods=["DELETE"])
def delete(rule_id):
    rule = CategoryRule.query.get_or_404(rule_id)
    db.session.delete(rule)
    db.session.commit()
    return "", 204


@bp.route("/match", methods=["POST"])
def match():
    """Given a list of descriptions, return suggested category + destination."""
    data = request.get_json()
    descriptions = data.get("descriptions", [])
    rules = CategoryRule.query.all()
    # sort: manual first, then longer patterns first (more specific)
    rules.sort(key=lambda r: (not r.is_manual, -len(r.pattern)))
    out = []
    for desc in descriptions:
        norm = _normalize(desc)
        hit = None
        for r in rules:
            if r.pattern in norm:
                hit = r
                break
        out.append({
            "description": desc,
            "category": hit.category if hit else None,
            "targetType": (hit.target_type or "expense") if hit else None,
            "targetId": hit.target_id if hit else None,
        })
    return jsonify(out)
