from flask import Blueprint, request, jsonify
from models import db, SavingsAccount

bp = Blueprint("savings", __name__, url_prefix="/api/savings")


@bp.route("", methods=["GET"])
def list_all():
    items = SavingsAccount.query.all()
    return jsonify([i.to_dict() for i in items])


@bp.route("", methods=["POST"])
def create():
    data = request.get_json()
    item = SavingsAccount(
        name=data["name"],
        balance=data.get("balance", 0),
        goal=data["goal"],
        interest_rate=data["interestRate"],
    )
    db.session.add(item)
    db.session.commit()
    return jsonify(item.to_dict()), 201


@bp.route("/<item_id>", methods=["DELETE"])
def delete(item_id):
    item = SavingsAccount.query.get_or_404(item_id)
    db.session.delete(item)
    db.session.commit()
    return "", 204


@bp.route("/<item_id>/balance", methods=["PATCH"])
def update_balance(item_id):
    item = SavingsAccount.query.get_or_404(item_id)
    data = request.get_json()
    item.balance += data["amount"]
    db.session.commit()
    return jsonify(item.to_dict())
