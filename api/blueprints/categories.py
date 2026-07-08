from flask import Blueprint, request, jsonify
from models import db, Category

bp = Blueprint("categories", __name__, url_prefix="/api/categories")


@bp.route("", methods=["GET"])
def list_all():
    type_filter = request.args.get("type")
    q = Category.query
    if type_filter:
        q = q.filter_by(type=type_filter)
    return jsonify([c.to_dict() for c in q.order_by(Category.type, Category.name).all()])


@bp.route("", methods=["POST"])
def create():
    data = request.get_json()
    name = (data.get("name") or "").strip()
    ctype = (data.get("type") or "").strip()
    if not name or ctype not in ("expense", "income"):
        return jsonify({"error": "invalid payload"}), 400
    existing = Category.query.filter_by(name=name, type=ctype).first()
    if existing:
        return jsonify(existing.to_dict()), 200
    cat = Category(name=name, type=ctype)
    db.session.add(cat)
    db.session.commit()
    return jsonify(cat.to_dict()), 201


@bp.route("/<cat_id>", methods=["DELETE"])
def delete(cat_id):
    cat = Category.query.get_or_404(cat_id)
    db.session.delete(cat)
    db.session.commit()
    return "", 204
