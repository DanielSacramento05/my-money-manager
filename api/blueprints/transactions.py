from flask import Blueprint, request, jsonify
from models import db, Transaction

bp = Blueprint("transactions", __name__, url_prefix="/api/transactions")


@bp.route("", methods=["GET"])
def list_all():
    items = Transaction.query.order_by(Transaction.date.desc()).all()
    return jsonify([i.to_dict() for i in items])


@bp.route("", methods=["POST"])
def create():
    data = request.get_json()
    item = Transaction(
        description=data["description"],
        amount=data["amount"],
        type=data["type"],
        category=data["category"],
        date=data["date"],
    )
    db.session.add(item)
    db.session.commit()
    return jsonify(item.to_dict()), 201


@bp.route("/<item_id>", methods=["PATCH"])
def update(item_id):
    item = Transaction.query.get_or_404(item_id)
    data = request.get_json() or {}
    if "description" in data:
        item.description = data["description"]
    if "amount" in data:
        item.amount = data["amount"]
    if "category" in data:
        item.category = data["category"]
    if "date" in data:
        item.date = data["date"]
    db.session.commit()
    return jsonify(item.to_dict())


@bp.route("/<item_id>", methods=["DELETE"])
def delete(item_id):
    item = Transaction.query.get_or_404(item_id)
    db.session.delete(item)
    db.session.commit()
    return "", 204
